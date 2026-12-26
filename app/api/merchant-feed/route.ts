/**
 * GET /api/merchant-feed
 *
 * Returns a Google Merchant Center compatible product feed in RSS/XML format.
 * Google Content API or Merchant Center feed fetch can call this URL.
 *
 * Also supports JSON format: /api/merchant-feed?format=json
 *
 * Feed includes all in-stock products with:
 * - g:id, g:title, g:description, g:link, g:image_link
 * - g:price, g:sale_price (if discounted), g:availability
 * - g:brand, g:condition, g:shipping (India)
 * - g:product_type (category), g:google_product_category
 * - g:identifier_exists
 *
 * Cache: 1 hour (products don't change that fast)
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const BASE = "https://www.shreeambikabeauty.com";

// Google product category IDs for beauty
const CATEGORY_MAP: Record<string, string> = {
  "Cosmetics":            "2174",   // Health & Beauty > Personal Care > Cosmetics
  "Makeup":               "2174",
  "Skin Care":            "2975",   // Health & Beauty > Personal Care > Skin Care
  "Hair Care":            "528",    // Health & Beauty > Hair Care
  "Body Care":            "567",    // Health & Beauty > Personal Care > Body Care
  "Perfumes":             "725",    // Health & Beauty > Fragrances
  "Electronics":          "2082",   // Electronics > Household Appliances > Personal Care Appliances
  "Purses & Bags":        "169",    // Apparel & Accessories > Handbags, Wallets & Cases
  "Wax & Accessories":    "2975",
  "Nail Art & Nail Care": "3573",   // Health & Beauty > Personal Care > Cosmetics > Nail Care
};

function escapeXml(str: string): string {
  return (str || "")
    .replace(/&/g,  "&amp;")
    .replace(/</g,  "&lt;")
    .replace(/>/g,  "&gt;")
    .replace(/"/g,  "&quot;")
    .replace(/'/g,  "&apos;");
}

function cloudinaryUrl(url: string): string {
  if (!url) return "";
  // Ensure w_800,h_800,c_pad,bg_white for Merchant Center requirements
  if (url.includes("res.cloudinary.com")) {
    return url.replace("/upload/", "/upload/w_800,h_800,c_pad,bg_white,f_jpg,q_auto/");
  }
  return url;
}

export async function GET(req: NextRequest) {
  const format = req.nextUrl.searchParams.get("format") || "xml";

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: products, error } = await supabase
    .from("products")
    .select("id,name,slug,brand,category,price,mrp,discount,images,description,in_stock,tags")
    .eq("in_stock", true)
    .not("slug", "is", null)
    .order("updated_at", { ascending: false })
    .limit(5000);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const items = (products || []).filter(p => p.slug && p.slug.trim() !== "");

  if (format === "json") {
    // JSON format for direct API ingestion
    const feed = items.map(p => ({
      id:                   p.slug,
      title:                `${p.name} | ${p.brand}`,
      description:          p.description || `${p.name} by ${p.brand}. 100% original ${p.category} product at Shree Ambika Beauty Shop Mumbai.`,
      link:                 `${BASE}/products/${p.slug}`,
      image_link:           cloudinaryUrl(p.images?.[0] || ""),
      additional_image_link: (p.images || []).slice(1, 4).map(cloudinaryUrl),
      availability:         "in_stock",
      price:                `${p.price} INR`,
      sale_price:           p.mrp && p.mrp > p.price ? `${p.price} INR` : undefined,
      brand:                p.brand,
      condition:            "new",
      google_product_category: CATEGORY_MAP[p.category] || "2174",
      product_type:         p.category,
      identifier_exists:    "no",
      shipping: [{
        country:  "IN",
        service:  "Standard",
        price:    "0 INR",
      }],
    }));

    return NextResponse.json({ products: feed, count: feed.length }, {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200" },
    });
  }

  // XML / RSS format (default) — Google Merchant Center RSS 2.0 feed
  const priceValidUntil = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
    .toISOString().split("T")[0];

  const xmlItems = items.map(p => {
    const title       = escapeXml(`${p.name} | ${p.brand}`);
    const description = escapeXml(
      p.description ||
      `${p.name} by ${p.brand}. 100% original ${p.category}. Buy at Shree Ambika Beauty Shop Mumbai — same-day delivery.`
    );
    const link      = `${BASE}/products/${p.slug}`;
    const imageLink = cloudinaryUrl(p.images?.[0] || "");
    const catId     = CATEGORY_MAP[p.category] || "2174";

    const addImages = (p.images || []).slice(1, 4)
      .map((img: string) => `<g:additional_image_link>${cloudinaryUrl(img)}</g:additional_image_link>`)
      .join("\n      ");

    const salePrice = p.mrp && p.mrp > p.price
      ? `<g:sale_price>${p.price} INR</g:sale_price><g:sale_price_effective_date>2026-01-01/${priceValidUntil}</g:sale_price_effective_date>`
      : "";

    return `    <item>
      <g:id>${escapeXml(p.slug)}</g:id>
      <g:title>${title}</g:title>
      <g:description>${description}</g:description>
      <g:link>${link}</g:link>
      <g:image_link>${imageLink}</g:image_link>
      ${addImages}
      <g:condition>new</g:condition>
      <g:availability>in_stock</g:availability>
      <g:price>${p.price} INR</g:price>
      ${salePrice}
      <g:brand>${escapeXml(p.brand)}</g:brand>
      <g:google_product_category>${catId}</g:google_product_category>
      <g:product_type>${escapeXml(p.category)}</g:product_type>
      <g:identifier_exists>no</g:identifier_exists>
      <g:shipping>
        <g:country>IN</g:country>
        <g:service>Standard</g:service>
        <g:price>0 INR</g:price>
      </g:shipping>
      <g:shipping_weight>0.3 kg</g:shipping_weight>
    </item>`;
  }).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Shree Ambika Beauty Shop — Product Feed</title>
    <link>${BASE}</link>
    <description>100% original beauty products at Shree Ambika Beauty Shop Mumbai — ${items.length} products in stock.</description>
    <language>en-IN</language>
${xmlItems}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type":  "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
    },
  });
}
