import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function isAuthenticated(req: NextRequest): boolean {
  return req.cookies.get("sabs_session")?.value === "authenticated";
}

const BASE = "https://www.shreeambikabeauty.com";
const INDEXNOW_KEY = "6a8a7ef7b99d788a77a16bca39eb08b1";

// Static high-priority URLs to always submit
const STATIC_URLS = [
  BASE,
  `${BASE}/products`,
  `${BASE}/blog`,
  `${BASE}/about`,
  `${BASE}/contact`,
  `${BASE}/faq`,
  `${BASE}/dahisar-beauty-shop`,
  `${BASE}/cosmetic-shop-mumbai`,
  `${BASE}/borivali-beauty-shop`,
  `${BASE}/kandivali-beauty-shop`,
  `${BASE}/mira-road-beauty-delivery`,
  `${BASE}/malad-beauty-shop`,
  `${BASE}/brands`,
  `${BASE}/categories`,
  `${BASE}/occasions`,
  `${BASE}/beauty-tips`,
  `${BASE}/reviews`,
  `${BASE}/wholesale`,
  `${BASE}/brands/lakme`,
  `${BASE}/brands/maybelline`,
  `${BASE}/brands/loreal-professionnel`,
  `${BASE}/brands/pilgrim`,
  `${BASE}/brands/wella-professionals`,
  `${BASE}/brands/insight-professional`,
  `${BASE}/brands/swiss-beauty`,
  `${BASE}/brands/garnier`,
  `${BASE}/brands/mamaearth`,
  `${BASE}/brands/matrix`,
  `${BASE}/categories/makeup`,
  `${BASE}/categories/skincare`,
  `${BASE}/categories/haircare`,
  `${BASE}/categories/cosmetics`,
  `${BASE}/categories/nail-art`,
  `${BASE}/occasions/wedding`,
  `${BASE}/occasions/party`,
  `${BASE}/occasions/festival`,
  `${BASE}/occasions/daily`,
  `${BASE}/beauty-tips/skin-care`,
  `${BASE}/beauty-tips/hair-care`,
  `${BASE}/beauty-tips/makeup`,
];

export async function POST(req: NextRequest) {
  if (!isAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  // Fetch recent products + blogs
  const [{ data: products }, { data: blogs }] = await Promise.all([
    supabase.from("products").select("slug").eq("in_stock", true).not("slug", "is", null).order("updated_at", { ascending: false }).limit(100),
    supabase.from("blog_posts").select("slug").eq("is_published", true).order("created_at", { ascending: false }).limit(50),
  ]);

  const productUrls = (products || []).filter(p => p.slug).map(p => `${BASE}/products/${p.slug}`);
  const blogUrls    = (blogs    || []).filter(b => b.slug).map(b => `${BASE}/blog/${b.slug}`);

  const allUrls = [...STATIC_URLS, ...productUrls, ...blogUrls].slice(0, 10000);

  // Submit to IndexNow (covers Bing, Yandex, Seznam, Naver)
  const indexNowPayload = {
    host: "www.shreeambikabeauty.com",
    key: INDEXNOW_KEY,
    keyLocation: `${BASE}/${INDEXNOW_KEY}.txt`,
    urlList: allUrls,
  };

  const results: Record<string, { status: number; ok: boolean }> = {};

  // Bing IndexNow
  try {
    const r = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(indexNowPayload),
      signal: AbortSignal.timeout(15000),
    });
    results.indexnow = { status: r.status, ok: r.ok };
  } catch (e) {
    results.indexnow = { status: 0, ok: false };
  }

  // Yandex IndexNow
  try {
    const r = await fetch("https://yandex.com/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(indexNowPayload),
      signal: AbortSignal.timeout(15000),
    });
    results.yandex = { status: r.status, ok: r.ok };
  } catch {
    results.yandex = { status: 0, ok: false };
  }

  return NextResponse.json({
    success: true,
    urlsSubmitted: allUrls.length,
    breakdown: { static: STATIC_URLS.length, products: productUrls.length, blogs: blogUrls.length },
    engines: results,
  });
}

// GET — allow quick manual trigger from browser (admin only)
export async function GET(req: NextRequest) {
  return POST(req);
}
