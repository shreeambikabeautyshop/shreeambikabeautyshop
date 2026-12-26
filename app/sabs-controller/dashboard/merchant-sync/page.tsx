"use client";
import { useState } from "react";
import Link from "next/link";

type FeedResult = {
  count?: number;
  products?: Array<{ id: string; title: string; price: string; availability: string }>;
  error?: string;
};

type SyncResult = {
  success?: boolean;
  message?: string;
  error?: string;
};

export default function MerchantSyncPage() {
  const [feedResult, setFeedResult]   = useState<FeedResult | null>(null);
  const [syncResult, setSyncResult]   = useState<SyncResult | null>(null);
  const [loading, setLoading]         = useState(false);
  const [syncing, setSyncing]         = useState(false);

  const checkFeed = async () => {
    setLoading(true);
    setFeedResult(null);
    try {
      const res  = await fetch("/api/merchant-feed?format=json");
      const data = await res.json() as FeedResult;
      setFeedResult(data);
    } catch (e) {
      setFeedResult({ error: e instanceof Error ? e.message : "Failed" });
    }
    setLoading(false);
  };

  const triggerSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res  = await fetch("/api/admin/merchant-sync", { method: "POST" });
      const data = await res.json() as SyncResult;
      setSyncResult(data);
    } catch (e) {
      setSyncResult({ error: e instanceof Error ? e.message : "Sync failed" });
    }
    setSyncing(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Merchant Center</h1>
        <p className="text-gray-500 text-sm mt-1">Google Shopping feed status &amp; sync</p>
      </div>

      {/* Feed URL card */}
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
        <h2 className="font-bold text-gray-700 mb-3">📦 Product Feed URL</h2>
        <div className="space-y-2">
          <div>
            <p className="text-xs text-gray-500 mb-1 font-semibold">XML Feed (for Merchant Center fetch schedule):</p>
            <code className="block bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs text-brand-primary break-all">
              https://www.shreeambikabeauty.com/api/merchant-feed
            </code>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-1 font-semibold">JSON Feed (for API ingestion):</p>
            <code className="block bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs text-brand-primary break-all">
              https://www.shreeambikabeauty.com/api/merchant-feed?format=json
            </code>
          </div>
        </div>

        <button
          onClick={checkFeed}
          disabled={loading}
          className="mt-4 flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-xl text-sm transition-colors"
        >
          {loading ? "Checking..." : "Check Feed Status"}
        </button>

        {feedResult && (
          <div className={`mt-3 rounded-xl p-3 text-sm ${feedResult.error ? "bg-red-50 border border-red-200 text-red-700" : "bg-green-50 border border-green-200 text-green-700"}`}>
            {feedResult.error
              ? `Error: ${feedResult.error}`
              : `✅ Feed working — ${feedResult.count} products in feed`
            }
            {feedResult.products && feedResult.products.length > 0 && (
              <div className="mt-2 space-y-1">
                <p className="text-xs font-bold text-gray-600">Sample products:</p>
                {feedResult.products.slice(0, 3).map((p) => (
                  <p key={p.id} className="text-xs text-gray-600">
                    • {p.title} — {p.price} ({p.availability})
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Merchant Center setup steps */}
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
        <h2 className="font-bold text-gray-700 mb-4">🛒 Merchant Center Setup Checklist</h2>
        <div className="space-y-3">
          {[
            {
              done: true,
              step: "Service account connected",
              detail: "merchant-api@shree-ambika-beauty-shop.iam.gserviceaccount.com is Owner in Search Console ✅",
            },
            {
              done: true,
              step: "Product feed URL created",
              detail: "https://www.shreeambikabeauty.com/api/merchant-feed — returns Google RSS 2.0 format",
            },
            {
              done: false,
              step: "Add feed in Merchant Center",
              detail: "Go to Products → Feeds → Add feed → Scheduled fetch → paste the feed URL above",
              link: "https://merchants.google.com/mc/feeds/create",
            },
            {
              done: false,
              step: "Set shipping settings",
              detail: "Merchant Center → Shipping → Add shipping service → India → Free above ₹999",
              link: "https://merchants.google.com/mc/shipping",
            },
            {
              done: false,
              step: "Set return policy",
              detail: "Merchant Center → Returns → Add return policy → 3 days return window",
              link: "https://merchants.google.com/mc/returns",
            },
            {
              done: false,
              step: "Verify business information",
              detail: "Business name, address, phone must match Search Console — check phone is +918291455297",
              link: "https://merchants.google.com/mc/settings",
            },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-gray-50">
              <span className={`text-lg flex-shrink-0 ${item.done ? "text-green-500" : "text-gray-300"}`}>
                {item.done ? "✅" : "⬜"}
              </span>
              <div className="flex-1">
                <p className={`text-sm font-semibold ${item.done ? "text-green-700" : "text-gray-800"}`}>
                  {item.step}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">{item.detail}</p>
                {item.link && !item.done && (
                  <a href={item.link} target="_blank" rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:underline font-semibold mt-1 inline-block">
                    Open in Merchant Center →
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick links */}
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
        <h2 className="font-bold text-gray-700 mb-3">🔗 Quick Links</h2>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: "Merchant Center", href: "https://merchants.google.com" },
            { label: "Products Feed", href: "https://merchants.google.com/mc/feeds" },
            { label: "Shipping Settings", href: "https://merchants.google.com/mc/shipping" },
            { label: "Return Policy", href: "https://merchants.google.com/mc/returns" },
            { label: "Rich Results Test", href: "https://search.google.com/test/rich-results?url=https%3A%2F%2Fwww.shreeambikabeauty.com%2Fproducts%2F" },
            { label: "Search Console", href: "https://search.google.com/search-console?resource_id=sc-domain%3Ashreeambikabeauty.com" },
          ].map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 p-3 bg-gray-50 hover:bg-blue-50 rounded-xl text-xs font-semibold text-gray-600 hover:text-blue-700 border border-gray-100 transition-colors">
              🔗 {l.label}
            </a>
          ))}
        </div>
      </div>

      <div className="text-center">
        <Link href="/sabs-controller/dashboard" className="text-sm text-brand-primary hover:underline">
          ← Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
