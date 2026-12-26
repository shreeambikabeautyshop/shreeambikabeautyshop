"use client";
import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

function SuccessContent() {
  const params           = useSearchParams();
  const orderId          = params.get("order_id")  || params.get("order") || "";
  const [status, setStatus] = useState<"verifying"|"success"|"pending"|"failed">("verifying");
  const [receipt, setReceipt]   = useState("");
  const [utr,     setUtr]       = useState("");
  const [courier, setCourier]   = useState("");
  const [delivery, setDelivery] = useState("");
  const [grandTotal, setGrandTotal] = useState(0);
  const hasVerified = useRef(false);

  useEffect(() => {
    if (!orderId || hasVerified.current) return;
    hasVerified.current = true;

    // Retrieve cart data saved before redirect
    const pending = sessionStorage.getItem("upi_pending_order");
    let cartData: Record<string, unknown> = {};
    if (pending) {
      try { cartData = JSON.parse(pending); } catch { /* ignore */ }
    }

    // Verify payment with our server
    (async () => {
      try {
        const res = await fetch("/api/verify-payment", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order_id:        orderId,
            client_order_id: (cartData.client_order_id as string) || (cartData.receipt as string) || "",
            ...cartData,
          }),
        });
        const data = await res.json();

        if (data.verified) {
          setStatus("success");
          setReceipt(data.receipt_no    || "");
          setUtr(data.utr_number        || "");
          setCourier(data.courier_name  || "");
          setDelivery(data.estimated_delivery || "");
          setGrandTotal((cartData.grand_total as number) || 0);
          sessionStorage.removeItem("upi_pending_order");
        } else if (data.status === "pending") {
          setStatus("pending");
        } else {
          setStatus("failed");
        }
      } catch {
        setStatus("failed");
      }
    })();
  }, [orderId]);

  if (status === "verifying") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="font-bold text-gray-700 text-lg">Payment verify ho rahi hai...</p>
          <p className="text-gray-400 text-sm mt-1">Kripya is page ko band mat karo</p>
        </div>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-lg">
          <div className="text-6xl mb-4">⏳</div>
          <h1 className="text-2xl font-bold text-yellow-600 mb-2">Payment Pending</h1>
          <p className="text-gray-600 text-sm mb-6">
            Aapki payment abhi tak confirm nahi hui. UPI app mein check karo ki payment successful tha ya nahi.
            Agar payment ho gayi ho toh 2-3 minute mein automatically confirm ho jayegi.
          </p>
          <div className="space-y-3">
            <a href={`/api/create-order`}
              className="block w-full bg-brand-primary text-white font-bold py-3 rounded-2xl">
              🔄 Dobara Try Karo
            </a>
            <a href={`https://wa.me/918291455297?text=Hi Vinod! Mera UPI payment pending hai. Order ID: ${orderId}`}
              target="_blank" rel="noopener noreferrer"
              className="block w-full bg-green-500 text-white font-bold py-3 rounded-2xl">
              💬 WhatsApp pe Help Lo
            </a>
            <Link href="/" className="block text-gray-400 text-sm">← Home</Link>
          </div>
        </div>
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-lg">
          <div className="text-6xl mb-4">❌</div>
          <h1 className="text-2xl font-bold text-red-600 mb-2">Payment Failed</h1>
          <p className="text-gray-600 text-sm mb-6">
            Payment confirm nahi ho saka. Agar aapke account se paisa kata hai toh WhatsApp pe contact karo.
          </p>
          <div className="space-y-3">
            <Link href="/cart"
              className="block w-full bg-brand-primary text-white font-bold py-3 rounded-2xl">
              🛒 Cart pe Wapas Jao
            </Link>
            <a href={`https://wa.me/918291455297?text=Hi Vinod! UPI payment fail hua. Order ID: ${orderId}`}
              target="_blank" rel="noopener noreferrer"
              className="block w-full bg-green-500 text-white font-bold py-3 rounded-2xl">
              💬 WhatsApp Support
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Success!
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-10">
      <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-lg">
        {/* Success icon */}
        <div className="text-center mb-6">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-5xl">✅</span>
          </div>
          <h1 className="text-2xl font-black text-gray-900">Order Confirmed!</h1>
          <p className="text-gray-500 text-sm mt-1">
            Aapka order successfully place ho gaya hai
          </p>
        </div>

        {/* Receipt details */}
        <div className="bg-gray-50 rounded-2xl p-4 space-y-3 mb-6">
          {receipt && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Receipt No.</span>
              <span className="font-bold text-gray-800">{receipt}</span>
            </div>
          )}
          {utr && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">UTR Number</span>
              <span className="font-bold text-gray-800 text-xs">{utr}</span>
            </div>
          )}
          {grandTotal > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Amount Paid</span>
              <span className="font-bold text-green-600">₹{grandTotal.toLocaleString("en-IN")}</span>
            </div>
          )}
          {courier && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Courier</span>
              <span className="font-bold text-gray-800">{courier}</span>
            </div>
          )}
          {delivery && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Expected Delivery</span>
              <span className="font-bold text-brand-primary">{delivery}</span>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="bg-brand-light rounded-2xl p-4 mb-6 text-xs text-gray-600">
          <p className="font-bold text-brand-primary mb-1">📦 Aage kya hoga?</p>
          <ul className="space-y-1">
            <li>• Vinod aapka order pack karega</li>
            <li>• Courier ka tracking number WhatsApp pe milega</li>
            <li>• Mumbai: same day delivery possible</li>
            <li>• Baaki India: 4–7 working days</li>
          </ul>
        </div>

        {/* Buttons */}
        <div className="space-y-3">
          <a href={`https://wa.me/918291455297?text=Hi Vinod! Mera order place ho gaya. Receipt: ${receipt}. Tracking kab milega?`}
            target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full bg-green-500 hover:bg-green-600 text-white font-bold py-3.5 rounded-2xl transition-colors">
            💬 WhatsApp Vinod for Update
          </a>
          <Link href="/my-orders"
            className="flex items-center justify-center gap-2 w-full border-2 border-gray-200 text-gray-700 font-bold py-3.5 rounded-2xl hover:border-brand-primary hover:text-brand-primary transition-colors">
            📋 My Orders Dekho
          </Link>
          <Link href="/products"
            className="flex items-center justify-center gap-2 w-full text-gray-400 text-sm py-2">
            🛍 Shopping Continue Karo
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
