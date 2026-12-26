"use client";
import { useState } from "react";

interface CartItem {
  id:    string;
  name:  string;
  brand: string;
  price: number;
  qty:   number;
}

interface Customer {
  full_name?: string;
  phone?:     string;
  email?:     string;
  address?:   string;
  pincode?:   string;
  city?:      string;
  state?:     string;
}

interface Props {
  items:            CartItem[];
  customer:         Customer;
  subtotal:         number;
  deliveryCharge:   number;
  deliveryMode:     "pickup" | "delivery";
  deliveryPincode?: string;
  courierName?:     string;
  courierDays?:     number;
  onSuccess:        (receiptNo: string, utrNumber: string, courierName?: string, estimatedDelivery?: string) => void;
  onFailure?:       (error: string) => void;
  disabled?:        boolean;
}

export default function UpiCheckout({
  items, customer, subtotal, deliveryCharge, deliveryMode,
  deliveryPincode, courierName, courierDays, onSuccess, onFailure, disabled,
}: Props) {
  const [loading,  setLoading]  = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [waiting,  setWaiting]  = useState(false);

  const grandTotal = subtotal + deliveryCharge;

  const handlePay = async () => {
    if (!grandTotal || grandTotal < 1) {
      setErrorMsg("Invalid order amount.");
      return;
    }
    setLoading(true);
    setErrorMsg("");

    try {
      // Step 1: Create order on UPI Gateway
      const res = await fetch("/api/create-order", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount:         grandTotal,   // ₹ — server handles conversion
          receipt:        `SABS-${Date.now()}`,
          customer_name:  customer.full_name  || "",
          customer_phone: customer.phone      || "",
          delivery_mode:  deliveryMode,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.payment_url) {
        throw new Error(data.error || "Could not create payment. Please try again.");
      }

      // Step 2: Save cart details to sessionStorage so we can retrieve after redirect
      sessionStorage.setItem("upi_pending_order", JSON.stringify({
        order_id:        data.order_id,
        client_order_id: data.client_order_id,
        items,
        customer,
        delivery_mode:   deliveryMode,
        delivery_charge: deliveryCharge,
        subtotal,
        grand_total:     grandTotal,
        courier_name:    courierName  || null,
        courier_days:    courierDays  || null,
      }));

      // Step 3: Redirect to UPI Gateway hosted checkout
      setWaiting(true);
      window.location.href = data.payment_url;

    } catch (err) {
      setLoading(false);
      setWaiting(false);
      const msg = err instanceof Error ? err.message : "Payment failed. Please retry.";
      setErrorMsg(msg);
      onFailure?.(msg);
    }
  };

  return (
    <div className="space-y-3">
      {/* Pay button */}
      <button
        onClick={handlePay}
        disabled={disabled || loading || waiting}
        className={`w-full flex items-center justify-center gap-2 font-bold py-4 rounded-2xl text-base transition-all shadow-sm ${
          loading || waiting
            ? "bg-gray-300 text-gray-500 cursor-not-allowed"
            : "bg-brand-primary hover:bg-brand-dark text-white"
        } disabled:opacity-60 disabled:cursor-not-allowed`}
      >
        {loading || waiting ? (
          <>
            <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            {waiting ? "Redirecting to UPI..." : "Creating order..."}
          </>
        ) : (
          <>
            <span className="text-xl">🏦</span>
            Pay ₹{grandTotal.toLocaleString("en-IN")} via UPI
          </>
        )}
      </button>

      {/* Trust badges */}
      <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-gray-400">
        <span className="flex items-center gap-1">🔒 100% Secure</span>
        <span>•</span>
        <span className="flex items-center gap-1">0% Extra Charges</span>
        <span>•</span>
        <span className="flex items-center gap-1">GPay · PhonePe · Paytm · BHIM</span>
      </div>

      {/* How it works */}
      <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-xs text-green-800">
        <p className="font-bold mb-1">💡 Kaise kaam karta hai:</p>
        <ol className="space-y-0.5 list-decimal list-inside">
          <li>Pay button dabao → UPI payment page pe jao</li>
          <li>QR code scan karo ya UPI app open karo</li>
          <li>Google Pay / PhonePe / Paytm se ₹{grandTotal.toLocaleString("en-IN")} pay karo</li>
          <li>Payment verify hote hi order confirm ho jayega ✅</li>
        </ol>
      </div>

      {/* Error */}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
          ❌ {errorMsg}
        </div>
      )}
    </div>
  );
}
