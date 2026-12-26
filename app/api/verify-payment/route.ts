/**
 * POST /api/verify-payment
 * Called from payment success page — verifies UPI Gateway order status
 * Also receives webhook from UPI Gateway (order.paid event)
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

const UPI_GATEWAY_URL    = process.env.UPI_GATEWAY_URL     || "";
const UPI_GATEWAY_KEY    = process.env.UPI_GATEWAY_API_KEY  || "";
const UPI_GATEWAY_SECRET = process.env.UPI_GATEWAY_API_SECRET || "";
const WEBHOOK_SECRET     = process.env.UPI_GATEWAY_WEBHOOK_SECRET || "";

// ── Save order to Supabase ───────────────────────────────────────────────────
async function saveOrder(params: {
  receiptNo:      string;
  gatewayOrderId: string;
  utrNumber?:     string;
  items:          unknown[];
  customer:       Record<string, string>;
  deliveryMode:   string;
  deliveryCharge: number;
  subtotal:       number;
  grandTotal:     number;
  courierName?:   string;
  courierDays?:   number;
}) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const productNames = (params.items || [])
      .map((i: unknown) => {
        const item = i as { name: string; qty: number };
        return `${item.name} (x${item.qty})`;
      })
      .join(", ");

    let estimatedDelivery: string | null = null;
    if (params.deliveryMode === "delivery" && params.courierDays) {
      const edd = new Date();
      edd.setDate(edd.getDate() + Number(params.courierDays));
      estimatedDelivery = edd.toLocaleDateString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
      });
    }

    await supabase.from("sabs_orders").upsert(
      {
        sabs_order_id:       params.receiptNo,
        receipt_no:          params.receiptNo,
        upi_order_id:        params.gatewayOrderId,
        utr_number:          params.utrNumber || null,
        customer_id:         params.customer?.phone || null,
        customer_name:       params.customer?.full_name || "Customer",
        customer_phone:      params.customer?.phone || null,
        product_name:        productNames || "Order",
        product_price:       params.grandTotal || 0,
        subtotal:            params.subtotal || 0,
        delivery_charge:     params.deliveryCharge || 0,
        grand_total:         params.grandTotal || 0,
        items:               params.items || [],
        payment_method:      "upi",
        delivery_address:    params.customer?.address || null,
        delivery_pincode:    params.customer?.pincode || null,
        delivery_city:       params.customer?.city || null,
        delivery_state:      params.customer?.state || null,
        status:              "new",
        source:              params.deliveryMode === "pickup" ? "store_pickup" : "online_payment",
        courier_name:        params.courierName || null,
        estimated_delivery:  estimatedDelivery,
        shiprocket_order_id: null,
        shipment_id:         null,
        created_at:          new Date().toISOString(),
      },
      { onConflict: "receipt_no" } // prevent duplicate on webhook + verify race
    );
    return true;
  } catch (err) {
    console.warn("Order DB save failed:", err);
    return false;
  }
}

// ── POST handler — two modes ─────────────────────────────────────────────────
// Mode 1: Called from success page with { order_id, client_order_id, ...cart }
// Mode 2: Webhook from UPI Gateway with X-Signature header (order.paid event)
export async function POST(req: NextRequest) {
  const signature = req.headers.get("x-signature");

  // ── Mode 2: UPI Gateway Webhook ──────────────────────────────────────────
  if (signature) {
    const rawBody = await req.text();

    // Verify HMAC-SHA256 signature: "t=<unix>,v1=<hex>"
    if (WEBHOOK_SECRET) {
      const match = signature.match(/^t=(\d+),v1=([a-f0-9]{64})$/);
      if (!match) {
        return NextResponse.json({ error: "Invalid signature format" }, { status: 401 });
      }
      const [, timestamp, hmac] = match;
      // Reject timestamps older than 5 minutes
      if (Math.abs(Date.now() / 1000 - parseInt(timestamp)) > 300) {
        return NextResponse.json({ error: "Timestamp too old" }, { status: 401 });
      }
      const expected = crypto
        .createHmac("sha256", WEBHOOK_SECRET)
        .update(`${timestamp}.${rawBody}`)
        .digest("hex");
      if (!crypto.timingSafeEqual(Buffer.from(hmac, "hex"), Buffer.from(expected, "hex"))) {
        return NextResponse.json({ error: "Signature mismatch" }, { status: 401 });
      }
    }

    const event = JSON.parse(rawBody);

    if (event.event === "order.paid") {
      const order = event.data?.order;
      if (order) {
        // Update order status in DB — receipt_no = client_order_id
        try {
          const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!
          );
          await supabase
            .from("sabs_orders")
            .update({ utr_number: order.utr || null, status: "new" })
            .eq("upi_order_id", order.order_id);
        } catch { /* non-blocking */ }
      }
    }

    return NextResponse.json({ received: true });
  }

  // ── Mode 1: Called from success/return page ───────────────────────────────
  try {
    const body = await req.json();
    const {
      order_id,         // UPI Gateway order_id (ORDXXX...)
      client_order_id,  // our SABS-xxx receipt no
      items,
      customer,
      delivery_mode,
      delivery_charge,
      subtotal,
      grand_total,
      courier_name,
      courier_days,
    } = body;

    if (!order_id && !client_order_id) {
      return NextResponse.json(
        { error: "order_id or client_order_id required" },
        { status: 400 }
      );
    }

    // Verify order status with UPI Gateway API
    if (!UPI_GATEWAY_URL || !UPI_GATEWAY_KEY) {
      return NextResponse.json(
        { error: "UPI Gateway not configured" },
        { status: 503 }
      );
    }

    const checkRes = await fetch(`${UPI_GATEWAY_URL}/api/v1/orders/${order_id}`, {
      headers: {
        "X-Api-Key":    UPI_GATEWAY_KEY,
        "X-Api-Secret": UPI_GATEWAY_SECRET,
      },
      signal: AbortSignal.timeout(10000),
    });

    const checkData = await checkRes.json();

    if (!checkRes.ok || !checkData.success) {
      return NextResponse.json(
        { error: "Could not verify payment status" },
        { status: 400 }
      );
    }

    const orderStatus = checkData.data?.status; // "paid" | "pending" | "expired"
    const utrNumber   = checkData.data?.utr;

    if (orderStatus !== "paid") {
      return NextResponse.json({
        success:  false,
        verified: false,
        status:   orderStatus,
        message:  orderStatus === "pending"
          ? "Payment not received yet. Please complete the UPI payment."
          : "Payment expired or failed.",
      }, { status: 400 });
    }

    // Payment confirmed — save to DB
    const receiptNo = client_order_id || `SABS-${Date.now().toString().slice(-8)}`;

    await saveOrder({
      receiptNo,
      gatewayOrderId: order_id,
      utrNumber,
      items:          items || [],
      customer:       customer || {},
      deliveryMode:   delivery_mode || "delivery",
      deliveryCharge: delivery_charge || 0,
      subtotal:       subtotal || 0,
      grandTotal:     grand_total || 0,
      courierName:    courier_name,
      courierDays:    courier_days,
    });

    // Calculate estimated delivery
    let estimatedDelivery: string | null = null;
    if (delivery_mode === "delivery" && courier_days) {
      const edd = new Date();
      edd.setDate(edd.getDate() + Number(courier_days));
      estimatedDelivery = edd.toLocaleDateString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
      });
    }

    return NextResponse.json({
      success:            true,
      verified:           true,
      receipt_no:         receiptNo,
      utr_number:         utrNumber || null,
      order_id,
      courier_name:       courier_name       || null,
      estimated_delivery: estimatedDelivery,
    });

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Verification failed";
    console.error("UPI verify-payment error:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
