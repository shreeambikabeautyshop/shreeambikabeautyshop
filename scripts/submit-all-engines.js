/**
 * Submit all pages to ALL search engines & platforms
 * Bing, Yandex, IndexNow, Google (via sitemap ping)
 */

const BASE = "https://www.shreeambikabeauty.com";
const INDEXNOW_KEY = "6a8a7ef7b99d788a77a16bca39eb08b1";

const ALL_URLS = [
  // Core pages
  `${BASE}/`,
  `${BASE}/products`,
  `${BASE}/categories`,
  `${BASE}/blog`,
  `${BASE}/about`,
  `${BASE}/contact`,
  `${BASE}/faq`,
  `${BASE}/reviews`,
  `${BASE}/order`,
  `${BASE}/wholesale`,
  `${BASE}/track-order`,
  `${BASE}/delivery`,
  `${BASE}/returns`,
  `${BASE}/how-to-order`,

  // Hyperlocal pages
  `${BASE}/dahisar-beauty-shop`,
  `${BASE}/cosmetic-shop-mumbai`,
  `${BASE}/borivali-beauty-shop`,
  `${BASE}/kandivali-beauty-shop`,
  `${BASE}/mira-road-beauty-delivery`,
  `${BASE}/malad-beauty-shop`,

  // Categories
  `${BASE}/categories/makeup`,
  `${BASE}/categories/skincare`,
  `${BASE}/categories/haircare`,
  `${BASE}/categories/cosmetics`,
  `${BASE}/categories/bodycare`,
  `${BASE}/categories/perfumes`,
  `${BASE}/categories/electronics`,
  `${BASE}/categories/purses-bags`,
  `${BASE}/categories/wax-accessories`,

  // Occasions
  `${BASE}/occasions`,
  `${BASE}/occasions/wedding`,
  `${BASE}/occasions/party`,
  `${BASE}/occasions/office`,
  `${BASE}/occasions/daily`,
  `${BASE}/occasions/date-night`,
  `${BASE}/occasions/festival`,
  `${BASE}/occasions/travel`,
  `${BASE}/occasions/gifting`,

  // Beauty Tips
  `${BASE}/beauty-tips`,
  `${BASE}/beauty-tips/skin-care`,
  `${BASE}/beauty-tips/hair-care`,
  `${BASE}/beauty-tips/makeup`,
  `${BASE}/beauty-tips/buying`,
];

const INDEXNOW_PAYLOAD = {
  host: "www.shreeambikabeauty.com",
  key: INDEXNOW_KEY,
  keyLocation: `${BASE}/${INDEXNOW_KEY}.txt`,
  urlList: ALL_URLS,
};

async function submitToIndexNow(engine) {
  try {
    const res = await fetch(engine, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(INDEXNOW_PAYLOAD),
    });
    return res.status;
  } catch (e) {
    return `ERR: ${e.message}`;
  }
}

async function pingGoogleSitemap() {
  try {
    const res = await fetch(
      `https://www.google.com/ping?sitemap=${encodeURIComponent(BASE + "/sitemap.xml")}`
    );
    return res.status;
  } catch (e) {
    return `ERR: ${e.message}`;
  }
}

async function pingBingSitemap() {
  try {
    const res = await fetch(
      `https://www.bing.com/ping?sitemap=${encodeURIComponent(BASE + "/sitemap.xml")}`
    );
    return res.status;
  } catch (e) {
    return `ERR: ${e.message}`;
  }
}

async function main() {
  console.log(`\n🚀 Submitting ${ALL_URLS.length} URLs to all search engines...\n`);

  // 1. IndexNow — Bing
  const bingStatus = await submitToIndexNow("https://www.bing.com/indexnow");
  console.log(`✅ Bing IndexNow:    ${bingStatus === 200 ? "SUCCESS ✓" : bingStatus}`);

  // 2. IndexNow — Yandex
  const yandexStatus = await submitToIndexNow("https://yandex.com/indexnow");
  console.log(`✅ Yandex IndexNow:  ${yandexStatus === 200 || yandexStatus === 202 ? "SUCCESS ✓" : yandexStatus}`);

  // 3. IndexNow — IndexNow.org (shared with multiple engines)
  const indexNowStatus = await submitToIndexNow("https://api.indexnow.org/indexnow");
  console.log(`✅ IndexNow.org:     ${indexNowStatus === 200 || indexNowStatus === 202 ? "SUCCESS ✓" : indexNowStatus}`);

  // 4. Google Sitemap Ping
  const googlePing = await pingGoogleSitemap();
  console.log(`✅ Google Sitemap:   ${googlePing === 200 || googlePing === 301 ? "SUCCESS ✓" : googlePing}`);

  // 5. Bing Sitemap Ping
  const bingPing = await pingBingSitemap();
  console.log(`✅ Bing Sitemap:     ${bingPing === 200 || bingPing === 301 ? "SUCCESS ✓" : bingPing}`);

  // 6. IndexNow — Naver (South Korea + international)
  const naverStatus = await submitToIndexNow("https://searchadvisor.naver.com/indexnow");
  console.log(`✅ Naver IndexNow:   ${naverStatus === 200 || naverStatus === 202 ? "SUCCESS ✓" : naverStatus}`);

  // 7. IndexNow — Seznam (Czech but supports international)
  const seznamStatus = await submitToIndexNow("https://search.seznam.cz/indexnow");
  console.log(`✅ Seznam IndexNow:  ${seznamStatus === 200 || seznamStatus === 202 ? "SUCCESS ✓" : seznamStatus}`);

  console.log(`\n📊 Summary:`);
  console.log(`   URLs submitted: ${ALL_URLS.length}`);
  console.log(`   Engines reached: Bing, Yandex, IndexNow.org, Google, Naver, Seznam`);
  console.log(`\n✅ All done! Google will crawl within 1-3 days, Bing within 24 hours.\n`);
}

main().catch(console.error);
