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
    process.env.GEMINI_API_KEY_10, process.env.GEMINI_API_KEY_11,
  ]) { if (k) keys.push(k); }
  return keys;
}

// Gemini 2.0 Flash Exp — supports image generation free via generateContent
// responseModalities: ["image","text"] returns inline image data
const IMAGE_GEN_MODELS = [
  "gemini-2.0-flash-exp",
  "gemini-2.0-flash-preview-image-generation",
];

async function generateOneImage(prompt: string, key: string, model: string): Promise<string | null> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["image", "text"],
          temperature: 0.8,
        },
      }),
      signal: AbortSignal.timeout(30000),
    }
  );

  if (!res.ok) return null;

  const data = await res.json() as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { mimeType: string; data: string };
          text?: string;
        }>;
      };
    }>;
  };

  const parts = data?.candidates?.[0]?.content?.parts || [];
  const imgPart = parts.find((p) => p.inlineData?.data);
  if (imgPart?.inlineData) {
    return `data:${imgPart.inlineData.mimeType};base64,${imgPart.inlineData.data}`;
  }
  return null;
}

export async function POST(req: NextRequest) {
  if (!isAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { productName, category, steps } = await req.json() as {
    productName: string;
    category: string;
    steps: string[];
  };

  if (!productName || !steps?.length) {
    return NextResponse.json({ error: "productName and steps required" }, { status: 400 });
  }

  const keys = getGeminiKeys();
  if (!keys.length) {
    return NextResponse.json({ error: "No Gemini keys configured" }, { status: 422 });
  }

  // Generate 3 "how to use" step images
  const prompts = steps.slice(0, 3).map((step, i) => {
    const stepNum = i + 1;
    return (
      `Photorealistic product usage photo, step ${stepNum} of 3 for ${productName} (${category}). ` +
      `Action: "${step}". ` +
      `Close-up of hands using the product on skin or nails, clean white or light gray studio background. ` +
      `Professional beauty product photography style, soft lighting, no text, no watermark, square crop.`
    );
  });

  const images: (string | null)[] = [];

  for (const prompt of prompts) {
    let generated: string | null = null;
    // Try each model × first few keys
    outerLoop:
    for (const model of IMAGE_GEN_MODELS) {
      for (let ki = 0; ki < Math.min(keys.length, 5); ki++) {
        try {
          generated = await generateOneImage(prompt, keys[ki], model);
          if (generated) break outerLoop;
        } catch {
          // Try next
        }
      }
    }
    images.push(generated);
  }

  const successCount = images.filter(Boolean).length;

  return NextResponse.json({
    success: successCount > 0,
    images,  // array of 3: data:image/... base64 strings or null
    generated: successCount,
    total: 3,
  });
}
