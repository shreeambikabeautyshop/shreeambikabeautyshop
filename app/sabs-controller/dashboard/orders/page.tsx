"use client";
import { useEffect, useState, useCallback } from "react";
import {
  FiTruck, FiRefreshCw, FiPackage, FiCheckCircle, FiClock,
  FiMapPin, FiPhone, FiCalendar, FiExternalLink, FiAlertCircle,
} from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";

type OrderStatus = "new" | "ready_to_ship" | "in_transit" | "delivered" | "rto";

interface Order {
  id: string;
  sabs_order_id: string;
  receipt_no: string;
  upi_order_id: string;
  utr_number: string;
  shiprocket_order_id: string;
  shipment_id: string;
  awb: string | null;
  awb_code: string | null;
  courier_name: string | null;
  estimated_delivery: string | null;
  customer_name: string;
  customer_phone: string;
  product_name: string;
  product_price: number;
  grand_total: number;
  subtotal: number;
  delivery_charge: number;
  items: Record<string, unknown>[];
  delivery_address: string | null;
  delivery_pincode: string | null;
  delivery_city: string | null;
  delivery_state: string | null;
  status: OrderStatus;
  source: string;
  payment_method: string;
  manifest_url: string | null;
  label_url: string | null;
  tracking_url: string | null;
  created_at: string;
  updated_at: string | null;
}

const STATUS_TABS: { key: OrderStatus | "all"; label: string; color: string }[] = [
  { key: "all",           label: "All",            color: "bg-gray-500" },
  { key: "new",           label: "New",            color: "bg-blue-500" },
  { key: "ready_to_ship", label: "Ready to Ship",  color: "bg-orange-500" },
  { key: "in_transit",    label: "In Transit",     color: "bg-purple-500" },
  { key: "delivered",     label: "Delivered",      color: "bg-green-500" },
  { key: "rto",           label: "RTO",            color: "bg-red-500" },
];

const STATUS_STYLES: Record<OrderStatus, string> = {
  new:           "bg-blue-100 text-blue-700",
  ready_to_ship: "bg-orange-100 text-orange-700",
  in_transit:    "bg-purple-100 text-purple-700",
  delivered:     "bg-green-100 text-green-700",
  rto:           "bg-red-100 text-red-700",
};

const STATUS_LABELS: Record<OrderStatus, string> = {
  new:           "New",
  ready_to_ship: "Ready to Ship",
  in_transit:    "In Transit",
  delivered:     "Delivered",
  rto:           "RTO",
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
}

export default function OrdersPage() {
  const [orders, setOrders]     = useState<Order[]>([]);
  const [loading, setLoading]   = useState(true);
  const [tab, setTab]           = useState<OrderStatus | "all">("all");
  const [rtsLoading, setRtsLoading]       = useState<Record<string, boolean>>({});
  const [cancelLoading, setCancelLoading] = useState<Record<string, boolean>>({});
  const [deleteLoading, setDeleteLoading] = useState<Record<string, boolean>>({});
  const [srCreateLoading, setSrCreateLoading] = useState<Record<string, boolean>>({});
  const [toast, setToast]       = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders?status=${tab}`);
      const json = await res.json();
      setOrders(json.data || []);
    } catch { setOrders([]); }
    setLoading(false);
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  // ── Mark Ready to Ship ───────────────────────────────────────────────────
  const markReadyToShip = async (order: Order) => {
    setRtsLoading(prev => ({ ...prev, [order.id]: true }));

    // Step 1: If no Shiprocket order yet → create it first
    if (!order.shiprocket_order_id) {
      showToast("Creating order in Shiprocket...", "success");
      try {
        // Parse items if available
        type OItem = { name: string; price?: number; qty?: number };
        const orderItems: OItem[] = Array.isArray(order.items) && order.items.length > 0
          ? (order.items as OItem[])
          : [{ name: order.product_name || "Beauty Product", price: order.product_price || 0, qty: 1 }];

        const createRes = await fetch("/api/admin/shiprocket/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order_id:          order.sabs_order_id,
            order_date:        new Date(order.created_at).toISOString().split("T")[0],
            customer_name:     order.customer_name,
            customer_phone:    order.customer_phone,
            delivery_address:  order.delivery_address || "Address",
            delivery_city:     order.delivery_city    || "Mumbai",
            delivery_state:    order.delivery_state   || "Maharashtra",
            delivery_pincode:  order.delivery_pincode || "400068",
            product_name:      orderItems.map(i => i.name).join(", "),
            product_price:     order.grand_total || order.product_price || 0,
            product_quantity:  orderItems.reduce((s, i) => s + (i.qty || 1), 0),
            weight:            0.3 * orderItems.length,
          }),
        });
        const createData = await createRes.json();

        if (!createRes.ok || !createData.success) {
          showToast(createData.error || "Failed to create Shiprocket order", "error");
          setRtsLoading(prev => ({ ...prev, [order.id]: false }));
          return;
        }

        // Update DB with Shiprocket IDs
        await fetch("/api/admin/orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: order.id,
            shiprocket_order_id: createData.shiprocket_order_id,
            shipment_id: createData.shipment_id,
            awb: createData.awb || null,
            courier_name: createData.courier_name || null,
            estimated_delivery: createData.estimated_delivery || null,
          }),
        });

        // Update local state
        order = {
          ...order,
          shiprocket_order_id: createData.shiprocket_order_id,
          shipment_id: createData.shipment_id,
          awb: createData.awb || order.awb,
        };
        setOrders(prev => prev.map(o => o.id === order.id ? { ...order } : o));

        if (createData.awb) {
          showToast(`Shiprocket order created! AWB: ${createData.awb}`, "success");
          // Update customer tracking
          await fetch("/api/admin/orders", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: order.id,
              status: "ready_to_ship",
              awb_code: createData.awb,
              tracking_url: `https://shiprocket.co/tracking/${createData.awb}`,
            }),
          });
          setOrders(prev => prev.map(o => o.id === order.id
            ? { ...o, status: "ready_to_ship", awb: createData.awb, awb_code: createData.awb }
            : o
          ));
          setRtsLoading(prev => ({ ...prev, [order.id]: false }));
          return;
        }

        showToast("Shiprocket order created! Now scheduling pickup...", "success");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Shiprocket error", "error");
        setRtsLoading(prev => ({ ...prev, [order.id]: false }));
        return;
      }
    }

    // Step 2: If shipment_id missing → fetch from Shiprocket
    if (!order.shipment_id) {
      try {
        const syncRes = await fetch(`/api/admin/shiprocket/track?order_id=${order.shiprocket_order_id}`);
        const syncData = await syncRes.json();
        const fetchedShipmentId = syncData?.details?.shipment_id || syncData?.shipment_id || null;
        if (fetchedShipmentId) {
          await fetch("/api/admin/orders", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: order.id, shipment_id: String(fetchedShipmentId), awb: syncData?.details?.awb_code || order.awb }),
          });
          setOrders(prev => prev.map(o => o.id === order.id ? { ...o, shipment_id: String(fetchedShipmentId) } : o));
          order = { ...order, shipment_id: String(fetchedShipmentId) };
        } else {
          showToast(`No shipment ID. Check Shiprocket → Orders for ${order.shiprocket_order_id}`, "error");
          setRtsLoading(prev => ({ ...prev, [order.id]: false }));
          return;
        }
      } catch {
        showToast("Could not fetch shipment details.", "error");
        setRtsLoading(prev => ({ ...prev, [order.id]: false }));
        return;
      }
    }

    // Step 3: Schedule pickup (Ready to Ship)
    try {
      const res = await fetch("/api/admin/shiprocket/ready-to-ship", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_db_id:  order.id,
          shipment_id:  order.shipment_id,
          awb:          order.awb,
        }),
      });
      let data: { success?: boolean; message?: string; error?: string; manifest_url?: string; label_url?: string } = {};
      try { data = await res.json(); } catch { data = { error: `Server error ${res.status}` }; }

      if (data.success) {
        showToast(data.message || "Pickup scheduled!");
        // Update local state
        setOrders(prev => prev.map(o =>
          o.id === order.id
            ? { ...o, status: "ready_to_ship" as const, manifest_url: data.manifest_url ?? null, label_url: data.label_url ?? null }
            : o
        ));
      } else {
        showToast(data.error || "Failed to schedule pickup", "error");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Network error", "error");
    }
    setRtsLoading(prev => ({ ...prev, [order.id]: false }));
  };

  // ── Manual status update ─────────────────────────────────────────────────
  const updateStatus = async (order: Order, newStatus: OrderStatus) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: order.id, status: newStatus }),
    });
    let data: { success?: boolean; error?: string } = {};
    try { data = await res.json(); } catch { data = { error: `Server error ${res.status}` }; }
    if (data.success) {
      setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: newStatus } : o));
      showToast(`Status updated to ${STATUS_LABELS[newStatus]}`);
    } else {
      showToast(data.error || "Failed to update status", "error");
    }
  };

  // ── Create in Shiprocket (without marking Ready to Ship) ────────────────
  // Lets Vinod compare Shiprocket rates vs local courier before deciding
  const createInShiprocket = async (order: Order) => {
    setSrCreateLoading(prev => ({ ...prev, [order.id]: true }));
    showToast("Creating order in Shiprocket...", "success");
    try {
      type OItem = { name: string; price?: number; qty?: number };
      const orderItems: OItem[] = Array.isArray(order.items) && order.items.length > 0
        ? (order.items as OItem[])
        : [{ name: order.product_name || "Beauty Product", price: order.product_price || 0, qty: 1 }];

      const res = await fetch("/api/admin/shiprocket/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id:         order.sabs_order_id,
          order_date:       new Date(order.created_at).toISOString().split("T")[0],
          customer_name:    order.customer_name,
          customer_phone:   order.customer_phone,
          delivery_address: order.delivery_address || "Address",
          delivery_city:    order.delivery_city    || "Mumbai",
          delivery_state:   order.delivery_state   || "Maharashtra",
          delivery_pincode: order.delivery_pincode || "400068",
          product_name:     orderItems.map(i => i.name).join(", "),
          product_price:    order.grand_total || order.product_price || 0,
          product_quantity: orderItems.reduce((s, i) => s + (i.qty || 1), 0),
          weight:           0.3 * orderItems.length,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(data.error || "Failed to create in Shiprocket", "error");
        setSrCreateLoading(prev => ({ ...prev, [order.id]: false }));
        return;
      }

      // Save Shiprocket IDs to DB (but keep status as "new")
      await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id:                  order.id,
          shiprocket_order_id: data.shiprocket_order_id,
          shipment_id:         data.shipment_id,
          awb:                 data.awb || null,
          courier_name:        data.courier_name || null,
          estimated_delivery:  data.estimated_delivery || null,
        }),
      });

      setOrders(prev => prev.map(o => o.id === order.id
        ? { ...o,
            shiprocket_order_id: data.shiprocket_order_id,
            shipment_id: data.shipment_id,
            awb: data.awb || o.awb,
            courier_name: data.courier_name || o.courier_name,
          }
        : o
      ));

      showToast(
        data.awb
          ? `✅ Created in Shiprocket! AWB: ${data.awb} via ${data.courier_name}`
          : `✅ Created in Shiprocket! Order: ${data.shiprocket_order_id} — now compare rates & click Ready to Ship when done`,
        "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Shiprocket error", "error");
    }
    setSrCreateLoading(prev => ({ ...prev, [order.id]: false }));
  };

  // ── Cancel Courier Order ─────────────────────────────────────────────────
  const cancelOrder = async (order: Order) => {
    if (!confirm(`Cancel courier for ${order.product_name}?\nAWB: ${order.awb || "none"}\nThis will cancel the shipment in Shiprocket.`)) return;
    setCancelLoading(prev => ({ ...prev, [order.id]: true }));
    try {
      const res = await fetch("/api/admin/shiprocket/cancel-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_db_id:         order.id,
          shiprocket_order_id: order.shiprocket_order_id,
          awb:                 order.awb,
        }),
      });
      let data: { success?: boolean; message?: string; error?: string } = {};
      try { data = await res.json(); } catch { data = { error: `Server error ${res.status}` }; }
      if (data.success) {
        showToast(data.message || "Order cancelled successfully");
        setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: "rto" } : o));
      } else {
        showToast(data.error || "Failed to cancel order", "error");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Network error", "error");
    }
    setCancelLoading(prev => ({ ...prev, [order.id]: false }));
  };

  // ── Delete Order (admin only) ────────────────────────────────────────────
  const deleteOrder = async (order: Order) => {
    if (!confirm(`Delete order ${order.receipt_no || order.sabs_order_id}?\n\nThis will permanently remove it from your admin panel.\nShiprocket order (if any) will NOT be cancelled automatically.`)) return;
    setDeleteLoading(prev => ({ ...prev, [order.id]: true }));
    try {
      const res = await fetch(`/api/admin/orders?id=${order.id}`, { method: "DELETE" });
      if (res.ok || res.status === 200 || res.status === 204) {
        setOrders(prev => prev.filter(o => o.id !== order.id));
        showToast(`Order ${order.receipt_no || order.sabs_order_id} deleted`);
      } else {
        // Fallback: use PATCH to mark as deleted
        const delRes = await fetch("/api/admin/orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: order.id, status: "rto" }),
        });
        if (delRes.ok) {
          setOrders(prev => prev.filter(o => o.id !== order.id));
          showToast(`Order removed from view`);
        } else {
          showToast("Could not delete order", "error");
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    }
    setDeleteLoading(prev => ({ ...prev, [order.id]: false }));
  };

  const counts = orders.reduce((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 right-6 z-50 px-5 py-3 rounded-2xl text-white text-sm font-bold shadow-xl transition-all ${
          toast.type === "success" ? "bg-green-500" : "bg-red-500"}`}>
          {toast.type === "success" ? "✅" : "⚠️"} {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <FiTruck size={22} className="text-orange-500" />
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Orders</h1>
            <p className="text-gray-500 text-sm mt-0.5">All WhatsApp orders — ship, track, manage</p>
          </div>
        </div>
        <button onClick={load} className="p-2 bg-gray-100 rounded-xl hover:bg-gray-200">
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
        {STATUS_TABS.filter(t => t.key !== "all").map(t => (
          <div key={t.key} className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm text-center">
            <p className="text-2xl font-black text-gray-800">{counts[t.key] || 0}</p>
            <p className="text-[10px] text-gray-500 mt-0.5">{t.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {STATUS_TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              tab === t.key ? `${t.color} text-white` : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
            {t.label}
            {t.key !== "all" && counts[t.key] > 0 && (
              <span className="ml-1.5 bg-white/30 px-1.5 py-0.5 rounded-full text-[9px]">{counts[t.key]}</span>
            )}
          </button>
        ))}
      </div>

      {/* Orders list */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <div key={i} className="h-24 bg-gray-100 rounded-2xl animate-pulse"/>)}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
          <FiPackage size={40} className="mx-auto mb-3 text-gray-300" />
          <p className="text-gray-400 text-sm font-semibold">No orders yet</p>
          <p className="text-gray-300 text-xs mt-1">Orders will appear here after clicking Ship on WhatsApp Analytics</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map(order => (
            <div key={order.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="p-4 flex flex-wrap gap-4">
                {/* Order ID + Status */}
                <div className="flex-shrink-0 min-w-[140px]">
                  <p className="text-[10px] text-gray-400 font-semibold uppercase">Order ID</p>
                  <p className="text-xs font-black text-gray-800 font-mono">{order.receipt_no || order.sabs_order_id}</p>
                  {order.utr_number && (
                    <p className="text-[9px] text-gray-500 font-mono mt-0.5">UTR: {order.utr_number}</p>
                  )}
                  {(order.payment_method === "razorpay" || order.payment_method === "upi") && (
                    <span className="text-[9px] bg-blue-100 text-blue-700 font-bold px-1.5 py-0.5 rounded mt-0.5 inline-block">
                      {order.payment_method === "upi" ? "UPI Payment" : "Online Payment"}
                    </span>
                  )}
                  <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_STYLES[order.status]}`}>
                    {STATUS_LABELS[order.status]}
                  </span>
                </div>

                {/* Customer */}
                <div className="flex-1 min-w-[140px]">
                  <p className="text-[10px] text-gray-400 font-semibold uppercase flex items-center gap-1"><FiPhone size={9}/> Customer</p>
                  <p className="text-sm font-bold text-gray-800">{order.customer_name}</p>
                  {order.customer_phone && (
                    <a href={`https://wa.me/91${order.customer_phone}`} target="_blank" rel="noopener noreferrer"
                      className="text-[10px] text-green-600 hover:underline flex items-center gap-1 mt-0.5">
                      <FaWhatsapp size={10}/> {order.customer_phone}
                    </a>
                  )}
                  {order.delivery_city && (
                    <p className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                      <FiMapPin size={9}/> {order.delivery_city}, {order.delivery_state} — {order.delivery_pincode}
                    </p>
                  )}
                </div>

                {/* Product */}
                <div className="flex-1 min-w-[140px]">
                  <p className="text-[10px] text-gray-400 font-semibold uppercase flex items-center gap-1"><FiPackage size={9}/> Product</p>
                  <p className="text-xs font-bold text-gray-800 line-clamp-2">{order.product_name}</p>
                  <p className="text-xs text-gray-500 font-semibold mt-0.5">
                    ₹{(order.grand_total || order.product_price || 0).toLocaleString("en-IN")}
                    {order.delivery_charge > 0 && <span className="text-gray-400"> (+₹{order.delivery_charge} delivery)</span>}
                  </p>
                </div>

                {/* Courier / AWB */}
                <div className="flex-1 min-w-[140px]">
                  <p className="text-[10px] text-gray-400 font-semibold uppercase flex items-center gap-1"><FiTruck size={9}/> Courier</p>
                  {order.courier_name ? (
                    <>
                      <p className="text-xs font-bold text-gray-800">{order.courier_name}</p>
                      {order.awb && (
                        <p className="text-[10px] font-mono text-gray-600 mt-0.5">AWB: {order.awb}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-[10px] text-gray-400">Not assigned yet</p>
                  )}
                  {order.estimated_delivery && (
                    <p className="text-[10px] text-green-600 font-bold mt-0.5 flex items-center gap-1">
                      <FiCalendar size={9}/> EDD: {order.estimated_delivery}
                    </p>
                  )}
                </div>

                {/* Date */}
                <div className="flex-shrink-0 text-right min-w-[90px]">
                  <p className="text-[10px] text-gray-400 font-semibold uppercase">Ordered</p>
                  <p className="text-[10px] font-semibold text-gray-700">{fmtDate(order.created_at)}</p>
                  <p className="text-[10px] text-gray-500">{fmtTime(order.created_at)}</p>
                </div>
              </div>

              {/* Action bar */}
              <div className="bg-gray-50 border-t border-gray-100 px-4 py-2.5 flex items-center gap-2 flex-wrap">
                {/* Create in Shiprocket — for new orders without Shiprocket order yet */}
                {order.status === "new" && !order.shiprocket_order_id && (
                  <button
                    onClick={() => createInShiprocket(order)}
                    disabled={srCreateLoading[order.id]}
                    title="Creates order in Shiprocket so you can compare courier rates — does NOT mark Ready to Ship"
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border-2 transition-colors ${
                      srCreateLoading[order.id]
                        ? "border-purple-200 bg-purple-50 text-purple-300 animate-pulse cursor-not-allowed"
                        : "border-purple-400 bg-white text-purple-600 hover:bg-purple-50"}`}>
                    <FiPackage size={11}/>
                    {srCreateLoading[order.id] ? "Creating..." : "Create in Shiprocket"}
                  </button>
                )}

                {/* Ready to Ship button — only for "new" orders */}
                {order.status === "new" && (
                  <button
                    onClick={() => markReadyToShip(order)}
                    disabled={rtsLoading[order.id]}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors ${
                      rtsLoading[order.id]
                        ? "bg-orange-100 text-orange-400 animate-pulse cursor-not-allowed"
                        : "bg-orange-500 hover:bg-orange-600 text-white"}`}>
                    <FiTruck size={11}/>
                    {rtsLoading[order.id] ? "Scheduling..." : "Ready to Ship"}
                  </button>
                )}

                {/* In Transit — for ready_to_ship */}
                {order.status === "ready_to_ship" && (
                  <button onClick={() => updateStatus(order, "in_transit")}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-purple-500 hover:bg-purple-600 text-white transition-colors">
                    <FiClock size={11}/> Mark In Transit
                  </button>
                )}

                {/* Delivered — for in_transit */}
                {order.status === "in_transit" && (
                  <button onClick={() => updateStatus(order, "delivered")}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-green-500 hover:bg-green-600 text-white transition-colors">
                    <FiCheckCircle size={11}/> Mark Delivered
                  </button>
                )}

                {/* Shiprocket link */}
                {order.shiprocket_order_id && (
                  <a href="https://app.shiprocket.in/seller/orders" target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors">
                    <FiExternalLink size={10}/> View in Shiprocket
                  </a>
                )}

                {/* AWB tracking link */}
                {order.awb && (
                  <a href={`https://shiprocket.co/tracking/${order.awb}`} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-700 transition-colors">
                    <FiTruck size={10}/> Track AWB
                  </a>
                )}

                {/* Label PDF */}
                {order.label_url && (
                  <a href={order.label_url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-green-100 hover:bg-green-200 text-green-700 transition-colors">
                    🏷️ Print Label
                  </a>
                )}

                {/* Manifest PDF */}
                {order.manifest_url && (
                  <a href={order.manifest_url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-teal-100 hover:bg-teal-200 text-teal-700 transition-colors">
                    📋 Manifest
                  </a>
                )}

                {/* WhatsApp customer with AWB */}
                {order.awb && order.customer_phone && (
                  <a href={`https://wa.me/91${order.customer_phone}?text=${encodeURIComponent(
[
  `Hi ${order.customer_name}! 😊`,
  ``,
  `Your order has been shipped! 🚀`,
  ``,
  `📦 *Product:* ${order.product_name}`,
  `🚚 *Courier:* ${order.courier_name || "—"}`,
  `🔖 *AWB No:* ${order.awb}`,
  order.estimated_delivery ? `📅 *Expected Delivery:* ${order.estimated_delivery}` : "",
  ``,
  `👉 Track here: https://shiprocket.co/tracking/${order.awb}`,
  ``,
  `Thank you for shopping at Shree Ambika Beauty Shop! 💄`,
  `📞 +918291455297`,
].filter(l => l !== null).join("\n")
                  )}`}
                    target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-green-500 hover:bg-green-600 text-white transition-colors">
                    <FaWhatsapp size={11}/> Send Tracking to Customer
                  </a>
                )}

                {/* RTO */}
                {(order.status === "in_transit" || order.status === "ready_to_ship") && (
                  <button onClick={() => updateStatus(order, "rto")}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-600 transition-colors ml-auto">
                    <FiAlertCircle size={10}/> Mark RTO
                  </button>
                )}

                {/* Cancel Courier */}
                {(order.status === "new" || order.status === "ready_to_ship") && order.shiprocket_order_id && (
                  <button
                    onClick={() => cancelOrder(order)}
                    disabled={cancelLoading[order.id]}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors ${
                      cancelLoading[order.id]
                        ? "bg-gray-100 text-gray-400 animate-pulse cursor-not-allowed"
                        : "bg-red-100 hover:bg-red-200 text-red-600"}`}>
                    <FiAlertCircle size={10}/>
                    {cancelLoading[order.id] ? "Cancelling..." : "Cancel Courier"}
                  </button>
                )}

                {/* Delete Order */}
                <button
                  onClick={() => deleteOrder(order)}
                  disabled={deleteLoading[order.id]}
                  title="Delete this order"
                  className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors ${
                    deleteLoading[order.id]
                      ? "bg-gray-100 text-gray-400 animate-pulse cursor-not-allowed"
                      : "bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-red-600"
                  }`}>
                  🗑️ {deleteLoading[order.id] ? "..." : "Delete"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Supabase SQL note — hidden once table is working */}
    </div>
  );
}

const SQL_CREATE_TABLE = `create table if not exists sabs_orders (
  id                  uuid default gen_random_uuid() primary key,
  sabs_order_id       text not null,
  shiprocket_order_id text,
  shipment_id         text,
  awb                 text,
  courier_name        text,
  estimated_delivery  text,
  customer_name       text not null,
  customer_phone      text,
  product_name        text,
  product_price       numeric,
  delivery_address    text,
  delivery_pincode    text,
  delivery_city       text,
  delivery_state      text,
  status              text default 'new',
  source              text default 'whatsapp',
  manifest_url        text,
  label_url           text,
  created_at          timestamptz default now(),
  updated_at          timestamptz
);`;
