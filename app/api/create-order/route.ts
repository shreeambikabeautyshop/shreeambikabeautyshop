/**
 * POST /api/create-order
 * Creates a UPI Gateway order — replaces Razorpay
 * Calls self-hosted UPI Gateway (mynkdev-21/upi-gateway)
 * 0% fees — direct UPI bank-to-bank settlement
 */
import { NextRequest, NextResponse } from "next/server";

const UPI_GATEWAY_URL    = process.env.UPI_GATEWAY_URL    || "";
const UPI_GATEWAY_KEY    = process.env.UPI_GATEWAY_API_KEY || "";
const UPI_GATEWAY_SECRET = process.env.UPI_GATEWAY_API_SECRET || "";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      amount,        // in rupees (₹) — NOT paise
      receipt,
      customer_name,
      customer_phone,
      delivery_mode,
    } = body;

    // Validate amount — minimum ₹1
    const amountRupees = typeof amount === "number"
      ? (amount > 1000 ? Math.round(amount / 100) : amount) // handle both paise and rupees input
      : 0;

    if (!amountRupees || amountRupees < 1) {
      return NextResponse.json(
        { error: "Amount must be at least ₹1" },
        { status: 400 }
      );
    }

    if (!UPI_GATEWAY_URL || !UPI_GATEWAY_KEY || !UPI_GATEWAY_SECRET) {
      return NextResponse.json(
        { error: "UPI Gateway not configured. Set UPI_GATEWAY_URL, UPI_GATEWAY_API_KEY, UPI_GATEWAY_API_SECRET in environment." },
        { status: 503 }
      );
    }

    const clientOrderId = receipt || `SABS-${Date.now()}`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.shreeambikabeauty.com";

    // Call UPI Gateway API
    const res = await fetch(`${UPI_GATEWAY_URL}/api/v1/orders`, {
      method:  "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key":    UPI_GATEWAY_KEY,
        "X-Api-Secret": UPI_GATEWAY_SECRET,
      },
      body: JSON.stringify({
        amount:          amountRupees,
        client_order_id: clientOrderId,
        redirect_url:    `${appUrl}/payment/success?order=${clientOrderId}`,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      console.error("UPI Gateway error:", data);
      return NextResponse.json(
        { error: data.message || data.error || "UPI Gateway order creation failed" },
        { status: res.status || 500 }
      );
    }

    return NextResponse.json({
      success:         true,
      order_id:        data.data.order_id,
      client_order_id: data.data.client_order_id,
      amount:          data.data.amount,
      currency:        "INR",
      payment_url:     data.data.payment_url,   // hosted checkout page
      upi_intent:      data.data.upi_intent,    // deep link for mobile
      expires_at:      data.data.expires_at,
    });

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Order creation failed";
    console.error("UPI Gateway create-order error:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
