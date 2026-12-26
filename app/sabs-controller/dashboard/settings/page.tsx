"use client";
import { useEffect, useState } from "react";
import {
  FiSettings, FiSave, FiToggleLeft, FiToggleRight,
  FiEye, FiEyeOff, FiGlobe, FiShoppingBag, FiMessageSquare,
  FiStar, FiTruck, FiPhone,
} from "react-icons/fi";
import { MdVerified, MdStorefront, MdNotifications } from "react-icons/md";

// ── Types ──────────────────────────────────────────────────────────────────
interface Settings {
  // Visibility
  show_price:        string; // show selling price
  site_mode:         string; // "full" | "home_only"
  // Store
  store_open:        string; // show "Open Now" badge
  show_whatsapp:     string; // show floating WhatsApp button
  show_call_button:  string; // show call button on mobile
  // Orders
  cod_available:     string; // show COD badge on products
  same_day_delivery: string; // show "Same Day Delivery" badge
  // Social proof
  show_reviews:      string; // show reviews section
  // Announcements
  announcement_text: string; // top banner text (empty = hidden)
}

const DEFAULT: Settings = {
  show_price:        "true",
  site_mode:         "full",
  store_open:        "true",
  show_whatsapp:     "true",
  show_call_button:  "true",
  cod_available:     "true",
  same_day_delivery: "true",
  show_reviews:      "true",
  announcement_text: "",
};

// ── Toggle Component ───────────────────────────────────────────────────────
function Toggle({
  label, desc, value, onChange, color = "green",
}: {
  label: string; desc: string; value: boolean;
  onChange: (v: boolean) => void; color?: "green" | "blue" | "orange" | "red";
}) {
  const colors = {
    green:  "bg-green-500 hover:bg-green-600",
    blue:   "bg-blue-500 hover:bg-blue-600",
    orange: "bg-orange-500 hover:bg-orange-600",
    red:    "bg-red-500 hover:bg-red-600",
  };
  return (
    <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-gray-100 hover:border-gray-200 transition-colors">
      <div className="flex-1 mr-4">
        <p className="font-semibold text-gray-800 text-sm">{label}</p>
        <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
      </div>
      <button
        onClick={() => onChange(!value)}
        className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition-all ${
          value ? `${colors[color]} text-white` : "bg-gray-100 text-gray-500 hover:bg-gray-200"
        }`}
      >
        {value ? <><FiToggleRight size={15} /> ON</> : <><FiToggleLeft size={15} /> OFF</>}
      </button>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then(({ data }) => {
        if (data) setSettings((prev) => ({ ...prev, ...data }));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const toggle = (key: keyof Settings) => (v: boolean) =>
    setSettings((prev) => ({ ...prev, [key]: v ? "true" : "false" }));

  const save = async () => {
    setSaving(true);
    await Promise.all(
      Object.entries(settings).map(([key, value]) =>
        fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value }),
        })
      )
    );
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const bool = (key: keyof Settings) => settings[key] === "true";

  if (loading) {
    return (
      <div className="max-w-2xl space-y-3">
        {[1,2,3,4,5].map(i => (
          <div key={i} className="h-16 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-2xl">

      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-brand-light rounded-xl flex items-center justify-center">
          <FiSettings size={20} className="text-brand-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Site Settings</h1>
          <p className="text-gray-500 text-sm">Control what customers see on the website</p>
        </div>
      </div>

      <div className="space-y-6 mb-8">

        {/* ── 1. Price Display ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <FiShoppingBag size={15} className="text-brand-primary" />
            <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Price Display</h2>
          </div>
          <div className="space-y-2">
            <Toggle
              label="Show Selling Price"
              desc="Display ₹299 on product cards and pages. Turn OFF to hide prices (customers WhatsApp to ask)"
              value={bool("show_price")}
              onChange={toggle("show_price")}
              color="green"
            />
            {!bool("show_price") && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 text-xs text-orange-700">
                ⚠️ Prices are hidden. Customers will see <strong>&quot;WhatsApp for Price&quot;</strong> on all products.
              </div>
            )}
          </div>
        </section>

        {/* ── 2. Store Status ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <MdStorefront size={15} className="text-brand-primary" />
            <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Store Status</h2>
          </div>
          <div className="space-y-2">
            <Toggle
              label="Store Open Badge"
              desc='Show green "Open Now" badge on homepage. Turn OFF on holidays.'
              value={bool("store_open")}
              onChange={toggle("store_open")}
              color="green"
            />
            <Toggle
              label="Same Day Delivery Badge"
              desc='Show "Same Day Delivery" badge on product cards'
              value={bool("same_day_delivery")}
              onChange={toggle("same_day_delivery")}
              color="blue"
            />
            <Toggle
              label="COD Available Badge"
              desc='Show "Cash on Delivery" badge on product pages'
              value={bool("cod_available")}
              onChange={toggle("cod_available")}
              color="blue"
            />
          </div>
        </section>

        {/* ── 3. Contact Buttons ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <FiPhone size={15} className="text-brand-primary" />
            <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Contact Buttons</h2>
          </div>
          <div className="space-y-2">
            <Toggle
              label="Floating WhatsApp Button"
              desc='Show the green floating "Order on WhatsApp" button on all pages'
              value={bool("show_whatsapp")}
              onChange={toggle("show_whatsapp")}
              color="green"
            />
            <Toggle
              label="Call Button (Mobile)"
              desc='Show "Call Now" button on mobile devices'
              value={bool("show_call_button")}
              onChange={toggle("show_call_button")}
              color="green"
            />
          </div>
        </section>

        {/* ── 4. Social Proof ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <FiStar size={15} className="text-brand-primary" />
            <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Social Proof</h2>
          </div>
          <div className="space-y-2">
            <Toggle
              label="Show Customer Reviews"
              desc='Display reviews section on homepage and product pages'
              value={bool("show_reviews")}
              onChange={toggle("show_reviews")}
              color="blue"
            />
          </div>
        </section>

        {/* ── 5. Announcement Banner ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <MdNotifications size={15} className="text-brand-primary" />
            <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Announcement Banner</h2>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-sm font-semibold text-gray-800 mb-1">Top Banner Text</p>
            <p className="text-xs text-gray-400 mb-3">Shows a scrolling banner at top of site. Leave empty to hide.</p>
            <input
              type="text"
              value={settings.announcement_text}
              onChange={(e) => setSettings((p) => ({ ...p, announcement_text: e.target.value }))}
              placeholder="e.g. 🎉 Diwali Sale — 20% OFF all orders above ₹999! WhatsApp: +91 82914 55297"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-brand-primary transition-colors"
            />
            {settings.announcement_text && (
              <div className="mt-3 bg-brand-primary text-white text-xs font-semibold px-4 py-2 rounded-xl">
                Preview: {settings.announcement_text}
              </div>
            )}
          </div>
        </section>

        {/* ── 6. Site Mode ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <FiGlobe size={15} className="text-brand-primary" />
            <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Site Mode</h2>
          </div>
          <div className="bg-red-50 rounded-2xl p-4 border border-red-100">
            <p className="text-xs text-gray-500 mb-3">
              <strong className="text-red-600">Home Only mode</strong> — only homepage is accessible. All other pages redirect to home. Use while setting up or during maintenance.
            </p>
            <Toggle
              label="Full Site (All pages visible)"
              desc={
                settings.site_mode === "home_only"
                  ? "⚠️ MAINTENANCE MODE — only homepage is live"
                  : "All pages accessible normally"
              }
              value={settings.site_mode !== "home_only"}
              onChange={(v) => setSettings((p) => ({ ...p, site_mode: v ? "full" : "home_only" }))}
              color={settings.site_mode === "home_only" ? "red" : "green"}
            />
          </div>
        </section>

      </div>

      {/* Save Button */}
      <button
        onClick={save}
        disabled={saving}
        className={`flex items-center gap-2 font-bold px-8 py-3.5 rounded-xl transition-all text-sm shadow-sm ${
          saved
            ? "bg-green-500 text-white"
            : "bg-brand-primary hover:bg-brand-dark text-white"
        } disabled:opacity-60`}
      >
        {saving ? (
          <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving...</>
        ) : saved ? (
          <><MdVerified size={16} /> Settings Saved!</>
        ) : (
          <><FiSave size={15} /> Save Settings</>
        )}
      </button>

      {/* ── UPI Gateway Setup ── */}
      <UpiGatewaySetup />

    </div>
  );
}

// ── UPI Gateway Setup Component ───────────────────────────────────────────────
function UpiGatewaySetup() {
  const [migrating, setMigrating] = useState(false);
  const [migrateResult, setMigrateResult] = useState<{ success?: boolean; message?: string; sql?: string } | null>(null);

  const runMigration = async () => {
    setMigrating(true);
    setMigrateResult(null);
    try {
      const res  = await fetch("/api/admin/migrate-upi", { method: "POST" });
      const data = await res.json();
      setMigrateResult(data);
    } catch (e) {
      setMigrateResult({ success: false, message: e instanceof Error ? e.message : "Failed" });
    }
    setMigrating(false);
  };

  return (
    <div className="mt-10 border-t border-gray-100 pt-8">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-lg">🏦</span>
        <h2 className="font-bold text-gray-700 text-sm uppercase tracking-wide">UPI Gateway Setup</h2>
        <span className="text-[10px] bg-green-100 text-green-700 font-bold px-2 py-0.5 rounded-full">0% Fees</span>
      </div>

      {/* Step guide */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5 mb-5 text-sm">
        <p className="font-bold text-blue-800 mb-3">📋 Setup Steps (One Time):</p>
        <ol className="space-y-2 text-blue-700 text-xs list-decimal list-inside">
          <li>
            Install UPI Gateway on a server/cPanel:{" "}
            <a href="https://github.com/mynkdev-21/upi-gateway" target="_blank" rel="noopener noreferrer"
              className="underline font-bold">github.com/mynkdev-21/upi-gateway</a>
          </li>
          <li>Add your UPI ID in Gateway Dashboard → Accounts</li>
          <li>Copy API Key + Secret from Gateway Dashboard → API &amp; Webhooks</li>
          <li>Add these in <strong>Vercel → Settings → Environment Variables</strong>:
            <div className="bg-white rounded-xl p-3 mt-2 font-mono text-[11px] space-y-1 text-gray-700">
              <div>UPI_GATEWAY_URL=<span className="text-blue-600">https://your-gateway-domain.com</span></div>
              <div>UPI_GATEWAY_API_KEY=<span className="text-blue-600">key_xxx</span></div>
              <div>UPI_GATEWAY_API_SECRET=<span className="text-blue-600">sec_xxx</span></div>
              <div>UPI_GATEWAY_WEBHOOK_SECRET=<span className="text-blue-600">whsec_xxx</span></div>
            </div>
          </li>
          <li>Set webhook URL in Gateway Dashboard → API &amp; Webhooks:
            <div className="bg-white rounded-xl p-2 mt-1 font-mono text-[11px] text-gray-700">
              https://www.shreeambikabeauty.com/api/verify-payment
            </div>
          </li>
          <li>Click <strong>"Run DB Migration"</strong> below (adds UPI columns to orders table)</li>
          <li>Redeploy Vercel — UPI payments will be live!</li>
        </ol>
      </div>

      {/* Migration button */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <p className="font-semibold text-gray-800 text-sm mb-1">Step 6: Run DB Migration</p>
        <p className="text-xs text-gray-400 mb-4">
          Adds <code className="bg-gray-100 px-1 rounded">upi_order_id</code> and{" "}
          <code className="bg-gray-100 px-1 rounded">utr_number</code> columns to the orders table.
          Safe to run multiple times — uses IF NOT EXISTS.
        </p>

        <button
          onClick={runMigration}
          disabled={migrating}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-colors"
        >
          {migrating
            ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Running...</>
            : "🗄️ Run DB Migration"
          }
        </button>

        {migrateResult && (
          <div className={`mt-4 rounded-xl p-4 text-sm ${migrateResult.success ? "bg-green-50 border border-green-200 text-green-700" : "bg-red-50 border border-red-200 text-red-700"}`}>
            <p className="font-bold mb-1">{migrateResult.success ? "✅" : "❌"} {migrateResult.message}</p>
            {/* If auto-migration failed, show SQL to run manually */}
            {!migrateResult.success && migrateResult.sql && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-semibold text-red-600">
                  Run this SQL manually in Supabase → SQL Editor
                </summary>
                <pre className="mt-2 bg-gray-900 text-green-400 rounded-xl p-3 text-[11px] overflow-x-auto whitespace-pre-wrap">
                  {migrateResult.sql}
                </pre>
                <a
                  href="https://supabase.com/dashboard/project/aukylplgvwreaovrfher/sql/new"
                  target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 mt-2 text-xs font-bold text-blue-600 underline"
                >
                  Open Supabase SQL Editor →
                </a>
              </details>
            )}
          </div>
        )}
      </div>

      {/* Current status */}
      <div className="mt-4 bg-gray-50 rounded-2xl p-4 border border-gray-100">
        <p className="text-xs font-bold text-gray-700 mb-2">📊 Current Payment Method Status:</p>
        <div className="space-y-1.5 text-xs text-gray-600">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ? "bg-red-400" : "bg-gray-300"}`} />
            <span>Razorpay: <strong className="text-red-600">Removed (0% fee UPI kaam karega)</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            <span>WhatsApp Order (COD): <strong className="text-green-600">Active ✅</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            <span>UPI Gateway: <strong className="text-blue-600">Configure karo (steps above)</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
}
