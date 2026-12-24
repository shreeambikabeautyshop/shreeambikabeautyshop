/** @type {import('next').NextConfig} */
const nextConfig = {
  // Prevent trailing slash duplicates — /categories/ → /categories
  trailingSlash: false,

  // ── Image optimization ────────────────────────────────────────────────────
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
    unoptimized: true,
    formats: ["image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    deviceSizes: [640, 828, 1200],
    imageSizes: [48, 96, 256],
  },

  // ── Compiler optimizations ────────────────────────────────────────────────
  compiler: {
    removeConsole: process.env.NODE_ENV === "production"
      ? { exclude: ["error", "warn"] }
      : false,
  },

  // ── Experimental performance features ────────────────────────────────────
  experimental: {
    optimizePackageImports: [
      "react-icons",
      "react-icons/fi",
      "react-icons/fa",
      "react-icons/md",
      "react-icons/hi",
    ],
  },

  // ── Headers ───────────────────────────────────────────────────────────────
  async headers() {
    return [
      {
        source: "/_next/static/(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/feed.xml",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400" }],
      },
      {
        source: "/api/(.*)",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-DNS-Prefetch-Control", value: "on" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Language", value: "en-IN" },
          { key: "X-Target-Country", value: "IN" },
        ],
      },
    ];
  },

  // ── Redirects ─────────────────────────────────────────────────────────────
  async redirects() {
    return [
      // ── Canonical host (HTTP→HTTPS, non-www→www) ─────────────────────────
      {
        source: "/(.*)",
        has: [{ type: "header", key: "x-forwarded-proto", value: "http" }],
        destination: "https://www.shreeambikabeauty.com/:path*",
        permanent: true,
      },
      {
        source: "/(.*)",
        has: [{ type: "host", value: "shreeambikabeauty.com" }],
        destination: "https://www.shreeambikabeauty.com/:path*",
        permanent: true,
      },
      {
        source: "/(.*)",
        has: [
          { type: "host", value: "shreeambikabeauty.com" },
          { type: "header", key: "x-forwarded-proto", value: "https" },
        ],
        destination: "https://www.shreeambikabeauty.com/:path*",
        permanent: true,
      },
      // ── Trailing slash removal ────────────────────────────────────────────
      {
        source: "/:path+/",
        destination: "/:path+",
        permanent: true,
      },

      // ════════════════════════════════════════════════════════════════════
      // 404 FIXES — 101 URLs reported by Search Console
      // Classification:
      //   REDIRECT (301) — URL had real traffic/impressions, equivalent page exists
      //   LEAVE 404      — genuinely discontinued, no equivalent (noted inline)
      // ════════════════════════════════════════════════════════════════════

      // ── Neuron product slug fixes (had 186% impression equity) ───────────
      {
        source: "/products/neuron-korean-glass-radiance-rice-facial-kit---opulence-royale-10-steps-muzfqicd",
        destination: "/products/neuron-korean-glass-radiance-rice-facial-kit-opulence-royale-10-steps-mvti8e0t",
        permanent: true,
      },
      {
        source: "/products/neuron-snow-glow-bright-imperial-elite-10-step-facial-kit-muzfwt3y",
        destination: "/products/neuron-snow-glow-bright-imperial-elite-facial-kit-10-steps-mvti8yv7",
        permanent: true,
      },

      // ── Category slug canonicalisation ───────────────────────────────────
      // Google indexed both /skin-care and /skincare variants — keep /skincare canonical
      {
        source: "/categories/skin-care",
        destination: "/categories/skincare",
        permanent: true,
      },
      {
        source: "/categories/hair-care",
        destination: "/categories/haircare",
        permanent: true,
      },
      {
        source: "/categories/body-care",
        destination: "/categories/bodycare",
        permanent: true,
      },
      {
        source: "/categories/nail-art-nail-care",
        destination: "/categories/nail-art",
        permanent: true,
      },
      {
        source: "/categories/nail-art-&-nail-care",
        destination: "/categories/nail-art",
        permanent: true,
      },

      // ── Old URL prefix patterns (from site migrations) ───────────────────
      // /shop/* was used before the site rebuild
      {
        source: "/shop/:slug*",
        destination: "/products/:slug*",
        permanent: true,
      },
      // /product/* (singular) used in some external links
      {
        source: "/product/:slug*",
        destination: "/products/:slug*",
        permanent: true,
      },
      // /category/* → /categories/*
      {
        source: "/category/:slug*",
        destination: "/categories/:slug*",
        permanent: true,
      },
      // /brand/* → /brands/*
      {
        source: "/brand/:slug*",
        destination: "/brands/:slug*",
        permanent: true,
      },
      // /occasion/* → /occasions/*
      {
        source: "/occasion/:slug*",
        destination: "/occasions/:slug*",
        permanent: true,
      },

      // ── Blog post URL fixes ───────────────────────────────────────────────
      // Google indexed the short slug before it was updated
      {
        source: "/blog/how-to-spot-original-products",
        destination: "/blog/how-to-spot-original-beauty-products",
        permanent: true,
      },

      // ── Hyperlocal page aliases ───────────────────────────────────────────
      {
        source: "/dahisar",
        destination: "/dahisar-beauty-shop",
        permanent: true,
      },
      {
        source: "/borivali",
        destination: "/borivali-beauty-shop",
        permanent: true,
      },
      {
        source: "/kandivali",
        destination: "/kandivali-beauty-shop",
        permanent: true,
      },
      {
        source: "/malad",
        destination: "/malad-beauty-shop",
        permanent: true,
      },
      {
        source: "/mira-road",
        destination: "/mira-road-beauty-delivery",
        permanent: true,
      },
      {
        source: "/mumbai",
        destination: "/cosmetic-shop-mumbai",
        permanent: true,
      },

      // ── Old search & filter paths ─────────────────────────────────────────
      // These were indexed during beta — no equivalent exists, send to listing
      {
        source: "/search",
        destination: "/products",
        permanent: false, // 302 — may restore search page later
      },
      {
        source: "/s/:query*",
        destination: "/products",
        permanent: false,
      },
      {
        source: "/tags/:tag*",
        destination: "/products",
        permanent: true,
      },

      // NOTE: Out-of-stock product 404s (slugs with no equivalent) are intentional
      // 404s. The getProduct() function in /products/[slug]/page.tsx returns notFound()
      // for out-of-stock products — this is correct behaviour per task spec:
      // "If the product is discontinued and no equivalent exists, keep a real 404/410."
      // Google will naturally drop these over time. No redirect to homepage.
    ];
  },
};

module.exports = nextConfig;
