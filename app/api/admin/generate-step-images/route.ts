import { NextRequest, NextResponse } from "next/server";

function isAuthenticated(req: NextRequest): boolean {
  return req.cookies.get("sabs_session")?.value === "authenticated";
}

function getGeminiKeys(): string[] {
  const keys: string[] = [];
  for (const k of [
    process.env.GEMINI_API_KEY,    process.env.GEMINI_API_KEY_1,
    process.env.GEMINI_API_KEY_2,  process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY_4,  process.env.GEMINI_API_KEY_5,
    process.env.GEMINI_API_KEY_6,  process.env.GEMINI_API_KEY_7,
    process.env.GEMINI_API_KEY_8,  process.env.GEMINI_API_KEY_9,
    process.env.GEMINI_API_KEY_10,
  ]) {
    if (k) keys.push(k);
  }
  return keys;
}

// Image generation models in priority order
const IMAGE_MODELS = [
  "gemini-2.0-flash-preview-image-generation",
  "gemini-2.0-flash-exp",
];

/**
 * Generate a single step image via Gemini
 * Returns base64 PNG string or null
 */
async function generateStepImage(
  prompt: string,
  keys: string[],
): Promise<string | null> {
  for (const model of IMAGE_MODELS) {
    for (const key of keys) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseModalities: ["TEXT", "IMAGE"],
                temperature: 0.7,
              },
            }),
            signal: AbortSignal.timeout(30000),
          }
        );

        if (!res.ok) {
          const err = await res.json().catch(() => ({})) as { error?: { status?: string } };
          // Permanent errors — skip model
          if (res.status === 400 || res.status === 403) break;
          // Quota — try next key
          if (res.status === 429 || err?.error?.status === "RESOURCE_EXHAUSTED") continue;
          break;
        }

        const data = await res.json() as {
          candidates?: Array<{
            content?: {
              parts?: Array<{
                text?: string;
                inlineData?: { mimeType: string; data: string };
              }>;
            };
          }>;
        };

        const parts = data.candidates?.[0]?.content?.parts || [];
        const imgPart = parts.find((p) => p.inlineData?.data);
        if (imgPart?.inlineData?.data) {
          return imgPart.inlineData.data; // base64 PNG
        }
      } catch {
        break; // network error — try next model
      }
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  if (!isAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { productName, brandName, category, steps } = await req.json() as {
    productName: string;
    brandName: string;
    category?: string;
    steps: string[]; // 3 step labels e.g. ["Remove Cuticles", "Clean Nails", "Professional Finish"]
  };

  if (!steps || steps.length < 3) {
    return NextResponse.json({ error: "3 steps required" }, { status: 400 });
  }

  const keys = getGeminiKeys();
  if (keys.length === 0) {
    return NextResponse.json({ error: "No Gemini key" }, { status: 500 });
  }

  // Build prompts for each step image — professional close-up beauty/product shots
  const prompts = steps.slice(0, 3).map((step, i) => {
    const context = category?.toLowerCase() || "beauty product";
    const basePrompts = [
      // Step 1 — before/prep
      `Close-up professional product photo: ${step} using ${brandName} ${productName}. ` +
      `Clean white background, beauty product photography style, sharp focus, ` +
      `soft studio lighting, top-down or 45-degree angle, Instagram-quality. ` +
      `Photorealistic, no text, no watermark.`,

      // Step 2 — during application
      `Professional close-up beauty photo showing: ${step}. ` +
      `${brandName} ${productName} in use, clean hands, elegant ${context} photography, ` +
      `white/light grey background, soft shadows, product visible, ` +
      `high resolution, studio quality, photorealistic.`,

      // Step 3 — result/finish
      `Beautiful professional result photo: ${step} with ${brandName} ${productName}. ` +
      `Perfect finish, elegant beauty shot, clean background, ` +
      `magazine quality photography, photorealistic, no text.`,
    ];
    return basePrompts[i] || `Professional product photography showing ${step} step for ${brandName} ${productName}`;
  });

  // Generate all 3 in parallel
  const results = await Promise.all(prompts.map((p) => generateStepImage(p, keys)));

  const images = results.map((r, i) => ({
    step: steps[i],
    imageBase64: r, // null if generation failed
    success: r !== null,
  }));

  return NextResponse.json({
    success: images.some((img) => img.success),
    images,
  });
}
