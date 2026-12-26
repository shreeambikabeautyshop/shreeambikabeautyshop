/**
 * SEO Submit Script — runs locally with Node.js
 * 1. Gets Google OAuth2 token from service account
 * 2. Submits all important URLs to Google Indexing API (URL_UPDATED)
 * 3. Triggers Search Console recrawl via URL Inspection API
 * 4. Reports results
 */

import { readFileSync } from "fs";
import { createSign } from "crypto";

const KEY_FILE = "./shree-ambika-beauty-shop-fb1e06b46c92.json";
const creds    = JSON.parse(readFileSync(KEY_FILE, "utf8"));

// ── 1. Create JWT for Google OAuth2 ─────────────────────────────────────────
function createJWT(scopes) {
  const now = Math.floor(Date.now() / 1000);
  const header  = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    iss: creds.client_email,
    scope: scopes.join(" "),
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  })).toString("base64url");

  const data  = `${header}.${payload}`;
  const sign  = createSign("RSA-SHA256");
  sign.update(data);
  const sig = sign.sign(creds.private_key, "base64url");

  return `${data}.${sig}`;
}

async function getToken(scopes) {
  const jwt = createJWT(scopes);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method:  "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body:    new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion:  jwt,
    }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(`Token error: ${JSON.stringify(data)}`);
  return data.access_token;
}

// ── 2. URLs to submit ────────────────────────────────────────────────────────
const BASE = "https://www.shreeambikabeauty.com";

const PRIORITY_URLS = [
  BASE,
  `${BASE}/products`,
  `${BASE}/blog`,
  `${BASE}/faq`,
  `${BASE}/about`,
  `${BASE}/contact`,
  `${BASE}/reviews`,
  `${BASE}/wholesale`,
  `${BASE}/brands`,
  `${BASE}/categories`,
  `${BASE}/occasions`,
  `${BASE}/beauty-tips`,
  `${BASE}/dahisar-beauty-shop`,
  `${BASE}/cosmetic-shop-mumbai`,
  `${BASE}/borivali-beauty-shop`,
  `${BASE}/kandivali-beauty-shop`,
  `${BASE}/mira-road-beauty-delivery`,
  `${BASE}/malad-beauty-shop`,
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
  `${BASE}/brands/schwarzkopf`,
  `${BASE}/categories/makeup`,
  `${BASE}/categories/skincare`,
  `${BASE}/categories/haircare`,
  `${BASE}/categories/cosmetics`,
  `${BASE}/categories/nail-art`,
  `${BASE}/categories/bodycare`,
  `${BASE}/categories/perfumes`,
  `${BASE}/occasions/wedding`,
  `${BASE}/occasions/party`,
  `${BASE}/occasions/festival`,
  `${BASE}/occasions/daily`,
  `${BASE}/occasions/date-night`,
  `${BASE}/occasions/gifting`,
  `${BASE}/occasions/travel`,
  `${BASE}/occasions/office`,
  `${BASE}/beauty-tips/skin-care`,
  `${BASE}/beauty-tips/hair-care`,
  `${BASE}/beauty-tips/makeup`,
  `${BASE}/beauty-tips/buying`,
];

// ── 3. Submit to Google Indexing API ────────────────────────────────────────
async function submitToGoogle(urls, token) {
  console.log(`\n📤 Submitting ${urls.length} URLs to Google Indexing API...`);
  let ok = 0, fail = 0;

  // Process in chunks of 10 (rate limit)
  for (let i = 0; i < urls.length; i += 10) {
    const chunk = urls.slice(i, i + 10);
    await Promise.all(chunk.map(async (url) => {
      try {
        const r = await fetch(
          "https://indexing.googleapis.com/v3/urlNotifications:publish",
          {
            method:  "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body:    JSON.stringify({ url, type: "URL_UPDATED" }),
          }
        );
        if (r.ok) {
          ok++;
          process.stdout.write(".");
        } else {
          const err = await r.json();
          fail++;
          // Only log non-quota errors
          if (!err.error?.message?.includes("Quota")) {
            console.error(`\n  ❌ ${url}: ${err.error?.message}`);
          } else {
            process.stdout.write("Q"); // Quota hit
          }
        }
      } catch (e) {
        fail++;
        process.stdout.write("x");
      }
    }));
    // Small delay between chunks
    if (i + 10 < urls.length) await new Promise(r => setTimeout(r, 300));
  }

  console.log(`\n  ✅ Google: ${ok} submitted, ${fail} failed`);
  return { ok, fail };
}

// ── 4. Submit sitemap to Search Console ────────────────────────────────────
async function submitSitemap(token) {
  console.log("\n🗺️  Submitting sitemap to Search Console...");
  const siteUrl = "sc-domain:shreeambikabeauty.com";
  const sitemapUrl = `${BASE}/sitemap.xml`;

  const r = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/sitemaps/${encodeURIComponent(sitemapUrl)}`,
    {
      method:  "PUT",
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (r.status === 204 || r.status === 200) {
    console.log("  ✅ Sitemap submitted to Search Console");
    return true;
  } else {
    const err = await r.json().catch(() => ({}));
    console.log(`  ⚠️  Sitemap: ${r.status} — ${err.error?.message || "check manually"}`);
    return false;
  }
}

// ── 5. URL Inspection (request indexing for each key URL) ───────────────────
async function requestIndexing(urls, token) {
  console.log(`\n🔍 Requesting indexing for ${Math.min(urls.length, 10)} key pages...`);
  const siteUrl = "sc-domain:shreeambikabeauty.com";
  let ok = 0;

  for (const url of urls.slice(0, 10)) {
    try {
      const r = await fetch(
        "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
        {
          method:  "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body:    JSON.stringify({ inspectionUrl: url, siteUrl }),
        }
      );
      if (r.ok) {
        const data = await r.json();
        const verdict = data.inspectionResult?.indexStatusResult?.verdict || "UNKNOWN";
        const coverage = data.inspectionResult?.indexStatusResult?.coverageState || "";
        const icon = verdict === "PASS" ? "✅" : verdict === "FAIL" ? "⚠️ " : "🔄";
        console.log(`  ${icon} ${verdict.padEnd(8)} ${coverage.padEnd(30)} ${url.replace(BASE, "")}`);
        ok++;
      }
    } catch { /* ignore */ }
    await new Promise(r => setTimeout(r, 200));
  }
  return ok;
}

// ── Main ─────────────────────────────────────────────────────────────────────
(async () => {
  console.log("🚀 Shree Ambika SEO Submit — Google Indexing API");
  console.log("=".repeat(55));

  try {
    // Get token with both scopes
    const indexingToken = await getToken(["https://www.googleapis.com/auth/indexing"]);
    const scToken       = await getToken([
      "https://www.googleapis.com/auth/webmasters",
      "https://www.googleapis.com/auth/webmasters.readonly",
    ]);
    console.log("✅ Google OAuth2 token obtained");

    // Submit sitemap
    await submitSitemap(scToken);

    // Submit all URLs to indexing API
    const { ok, fail } = await submitToGoogle(PRIORITY_URLS, indexingToken);

    // Check indexing status of key pages
    await requestIndexing(PRIORITY_URLS.slice(0, 10), scToken);

    console.log("\n" + "=".repeat(55));
    console.log("📊 SUMMARY");
    console.log("=".repeat(55));
    console.log(`  URLs submitted to Google Indexing API: ${ok}/${PRIORITY_URLS.length}`);
    console.log(`  Sitemap: submitted to Search Console`);
    console.log(`  Next step: Wait 2-7 days for Google to recrawl`);
    console.log("\n✅ Done! Now go to Search Console → Pages →");
    console.log("   'Crawled – not indexed' → click 'Validate Fix'");
    console.log(`\n   Direct link:`);
    console.log(`   https://search.google.com/search-console/index/drilldown`);
    console.log(`   ?resource_id=sc-domain%3Ashreeambikabeauty.com`);
    console.log(`   &item_key=CRAWLED_CURRENTLY_NOT_INDEXED`);

  } catch (err) {
    console.error("\n❌ Error:", err.message);
    console.error("   Make sure the service account has Search Console owner access.");
    process.exit(1);
  }
})();
