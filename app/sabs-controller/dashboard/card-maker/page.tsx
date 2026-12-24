"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { FiUpload, FiX, FiDownload, FiZap, FiRefreshCw, FiCheck, FiImage, FiAlertCircle } from "react-icons/fi";
import Image from "next/image";

interface AIProductInfo {
  productName: string;
  brandName: string;
  tagline: string;
  features: { icon: string; title: string; subtitle: string }[];
  bottomLabels: string[];
}

// ── Resize image for API ──────────────────────────────────────────────────────
function resizeImage(file: File, maxPx = 1024): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width, height } = img;
      if (width > maxPx || height > maxPx) {
        if (width > height) { height = Math.round((height * maxPx) / width); width = maxPx; }
        else { width = Math.round((width * maxPx) / height); height = maxPx; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error("Canvas toBlob failed")); return; }
        const reader = new FileReader();
        reader.onload = () => resolve({ base64: (reader.result as string).split(",")[1], mimeType: "image/jpeg" });
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      }, "image/jpeg", 0.85);
    };
    img.onerror = reject;
    img.src = url;
  });
}

// ── HF BRIA RMBG-2.0 background removal ──────────────────────────────────────
async function removeBgHF(base64: string, mimeType: string, retryCount = 0): Promise<string> {
  try {
    const res = await fetch("/api/admin/remove-bg", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64: base64, mimeType }),
    });
    const json = await res.json();
    if (res.status === 422 && json.fallback) return `data:${mimeType};base64,${base64}`;
    if (res.status === 503 && json.error === "model_loading" && retryCount < 3) {
      await new Promise((r) => setTimeout(r, (json.retryAfter || 20) * 1000));
      return removeBgHF(base64, mimeType, retryCount + 1);
    }
    if (!res.ok) return `data:${mimeType};base64,${base64}`;
    return `data:image/png;base64,${json.imageBase64}`;
  } catch {
    return `data:${mimeType};base64,${base64}`;
  }
}

// ── AI product analysis ───────────────────────────────────────────────────────
async function analyzeWithAI(base64: string, mimeType: string): Promise<AIProductInfo> {
  const res = await fetch("/api/admin/generate-product", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageBase64: base64, mimeType }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "AI analysis failed");
  const d = json.data;
  const benefits: string[] = Array.isArray(d.key_benefits) ? d.key_benefits.slice(0, 4) : [];
  const subs = ["Premium Quality", "High Performance", "Precision Grade", "Long Lasting"];
  const features = benefits.length > 0
    ? benefits.map((b: string, i: number) => ({
        icon: "",
        title: b.length > 30 ? b.substring(0, 30) : b,
        subtitle: subs[i] || "",
      }))
    : [
        { icon: "", title: "Premium Quality", subtitle: "Best in Class" },
        { icon: "", title: "High Performance", subtitle: "Professional Grade" },
        { icon: "", title: "Precision Design", subtitle: "Expert Crafted" },
        { icon: "", title: "Long Lasting", subtitle: "Durable Build" },
      ];

  let bottomLabels: string[] = [];
  if (d.how_to_use && typeof d.how_to_use === "string") {
    const raw = d.how_to_use as string;
    const numbered = raw.match(/\d+[.)]\s*([^.\d][^.]*?)(?=\s*\d+[.)]|$)/g);
    if (numbered && numbered.length >= 2) {
      bottomLabels = numbered
        .map((s) => s.replace(/^\d+[.)]\s*/, "").trim().split(/[.,]/)[0].trim())
        .slice(0, 3)
        .map((s) => (s.length > 18 ? s.substring(0, 17) + "..." : s));
    } else {
      bottomLabels = raw
        .split(/[.\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3)
        .map((s) => (s.length > 18 ? s.substring(0, 17) + "..." : s));
    }
  }
  if (bottomLabels.length < 3) {
    const tags: string[] = Array.isArray(d.tags) ? d.tags.slice(0, 3) : [];
    bottomLabels = (
      tags.length >= 3
        ? tags.map((t: string) => t.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()))
        : ["Prepare", "Apply", "Finish"]
    ).slice(0, 3);
  }
  return {
    productName: d.name || "Product",
    brandName: d.brand || "Brand",
    tagline: d.suitable_for || d.description?.split(".")[0] || "Professional Quality",
    features,
    bottomLabels,
  };
}

// ── Load image helper ─────────────────────────────────────────────────────────
function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("img load failed"));
    img.src = src;
  });
}

// ── Fallback shop header (drawn if Cloudinary image fails) ────────────────────
function drawShopHeader(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const pad = 8;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#8B0000"; ctx.lineWidth = 4; ctx.strokeRect(2, 2, W - 4, H - 4);
  const ROW1_H = Math.round(H * 0.195);
  const topGrad = ctx.createLinearGradient(0, 0, W, 0);
  topGrad.addColorStop(0, "#8B0000"); topGrad.addColorStop(0.5, "#C41E3A"); topGrad.addColorStop(1, "#8B0000");
  ctx.fillStyle = topGrad; ctx.fillRect(pad, pad, W - pad * 2, ROW1_H);
  ctx.fillStyle = "#FFD700"; ctx.font = `bold ${Math.round(H * 0.085)}px Arial`;
  ctx.textAlign = "left"; ctx.fillText("VINOD - 8291455297", pad + 10, ROW1_H * 0.65);
  ctx.fillStyle = "#FFD700"; ctx.font = `bold ${Math.round(H * 0.10)}px serif`;
  ctx.textAlign = "center"; ctx.fillText("|| \u0950 ||", W / 2, ROW1_H * 0.68);
  ctx.fillStyle = "#FFD700"; ctx.font = `bold ${Math.round(H * 0.085)}px Arial`;
  ctx.textAlign = "right"; ctx.fillText("VIKRAM - 8824728350", W - pad - 10, ROW1_H * 0.65);
  const BRAND_Y = ROW1_H + pad; const BRAND_H = Math.round(H * 0.30);
  ctx.fillStyle = "#fff"; ctx.fillRect(pad, BRAND_Y, W - pad * 2, BRAND_H);
  ctx.fillStyle = "#C41E3A";
  ctx.font = `900 ${Math.round(H * 0.22)}px serif`;
  ctx.textAlign = "center"; ctx.shadowColor = "rgba(139,0,0,0.3)"; ctx.shadowBlur = 3;
  ctx.fillText("\u0936\u094d\u0930\u0940 \u0905\u0902\u092c\u093f\u0915\u093e", W / 2, BRAND_Y + BRAND_H * 0.68);
  ctx.shadowBlur = 0;
  const SUB_Y = BRAND_Y + BRAND_H; const SUB_H = Math.round(H * 0.155);
  ctx.fillStyle = "#1a3a8a"; ctx.fillRect(pad, SUB_Y, W - pad * 2, SUB_H);
  ctx.fillStyle = "#ffffff"; ctx.font = `bold ${Math.round(H * 0.095)}px serif`;
  ctx.textAlign = "center";
  ctx.fillText("\u092c\u094d\u092f\u0942\u091f\u0940 \u0936\u0949\u092a | \u0930\u093f\u091f\u0932 \u0935\u0947\u0921\u093f\u0902\u0917 \u0921\u094d\u0930\u0947\u0938", W / 2, SUB_Y + SUB_H * 0.72);
  const BOT_Y = SUB_Y + SUB_H; const BOT_H = H - BOT_Y - pad;
  ctx.fillStyle = "#f5f0e0"; ctx.fillRect(pad, BOT_Y, W - pad * 2, BOT_H);
  ctx.fillStyle = "#8B0000"; ctx.font = `bold ${Math.round(H * 0.072)}px Arial`;
  ctx.textAlign = "left"; ctx.fillText("WHOLESALE & RETAIL", pad + 8, BOT_Y + BOT_H * 0.65);
  ctx.fillStyle = "#8B0000"; ctx.font = `bold ${Math.round(H * 0.072)}px Arial`;
  ctx.textAlign = "right"; ctx.fillText("FREE HOME DELIVERY", W - pad - 8, BOT_Y + BOT_H * 0.65);
  ctx.strokeStyle = "#8B0000"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(pad, H - pad); ctx.lineTo(W - pad, H - pad); ctx.stroke();
}

// ── Helper: rounded rectangle path ───────────────────────────────────────────
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ── Feature icon — canvas-native shapes (no emoji, crisp on all browsers) ─────
const ICON_TYPES = ["diamond", "scissors", "hand", "shield"];

function drawFeatureIcon(ctx: CanvasRenderingContext2D, type: string, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.strokeStyle = "#333333";
  ctx.lineWidth = Math.max(1.5, r * 0.13);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (type === "diamond") {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.75); ctx.lineTo(cx + r * 0.55, cy);
    ctx.lineTo(cx, cy + r * 0.75); ctx.lineTo(cx - r * 0.55, cy);
    ctx.closePath(); ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.25, cy - r * 0.35); ctx.lineTo(cx + r * 0.1, cy - r * 0.1);
    ctx.stroke();
  } else if (type === "scissors") {
    const pR = r * 0.12;
    ctx.beginPath(); ctx.arc(cx, cy, pR, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.08, cy - r * 0.08); ctx.lineTo(cx - r * 0.52, cy - r * 0.65); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - r * 0.52, cy - r * 0.65, pR * 1.1, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + r * 0.08, cy - r * 0.08); ctx.lineTo(cx + r * 0.52, cy - r * 0.65); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + r * 0.52, cy - r * 0.65, pR * 1.1, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.bezierCurveTo(cx - r * 0.2, cy + r * 0.3, cx - r * 0.55, cy + r * 0.5, cx - r * 0.45, cy + r * 0.72); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.bezierCurveTo(cx + r * 0.2, cy + r * 0.3, cx + r * 0.55, cy + r * 0.5, cx + r * 0.45, cy + r * 0.72); ctx.stroke();
  } else if (type === "hand") {
    const fw = r * 0.15;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy + r * 0.2);
    ctx.bezierCurveTo(cx - r * 0.7, cy - r * 0.1, cx - r * 0.5, cy - r * 0.5, cx - r * 0.3, cy - r * 0.35); ctx.stroke();
    for (let f = 0; f < 4; f++) {
      const fx = cx - r * 0.25 + f * r * 0.18, fh = r * (0.72 - f * 0.05);
      ctx.beginPath(); ctx.moveTo(fx, cy + r * 0.35); ctx.lineTo(fx, cy - fh * 0.5);
      ctx.quadraticCurveTo(fx, cy - fh * 0.65, fx + fw * 0.5, cy - fh * 0.65);
      ctx.quadraticCurveTo(fx + fw, cy - fh * 0.65, fx + fw, cy - fh * 0.5);
      ctx.lineTo(fx + fw, cy + r * 0.35); ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy + r * 0.2); ctx.lineTo(cx - r * 0.55, cy + r * 0.5);
    ctx.quadraticCurveTo(cx - r * 0.2, cy + r * 0.75, cx + r * 0.2, cy + r * 0.72);
    ctx.lineTo(cx + r * 0.48, cy + r * 0.35); ctx.stroke();
  } else {
    // shield
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.75); ctx.lineTo(cx + r * 0.6, cy - r * 0.45);
    ctx.lineTo(cx + r * 0.6, cy + r * 0.1);
    ctx.bezierCurveTo(cx + r * 0.6, cy + r * 0.5, cx, cy + r * 0.78, cx, cy + r * 0.78);
    ctx.bezierCurveTo(cx, cy + r * 0.78, cx - r * 0.6, cy + r * 0.5, cx - r * 0.6, cy + r * 0.1);
    ctx.lineTo(cx - r * 0.6, cy - r * 0.45); ctx.closePath(); ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.25, cy + r * 0.08); ctx.lineTo(cx - r * 0.02, cy + r * 0.3);
    ctx.lineTo(cx + r * 0.3, cy - r * 0.18); ctx.stroke();
  }
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────────────────────
// DRAW CARD — matches reference image layout exactly
// Canvas: 780×1040px
// ─────────────────────────────────────────────────────────────────────────────
async function drawCard(
  canvas: HTMLCanvasElement,
  _headerImg: HTMLImageElement | null,
  productImgSrc: string,
  info: AIProductInfo,
  price: string,
  howToUseImages: (string | null)[],
) {
  const W = 780, H = 1040;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // ── 1. Header ───────────────────────────────────────────────────────────────
  const HDR_H = 152;
  const SHOP_BOARD_URL = "https://res.cloudinary.com/zjlchjal/image/upload/shop-board_ykmh85.jpg";
  try {
    const boardImg = await loadImg(SHOP_BOARD_URL);
    ctx.drawImage(boardImg, 0, 0, W, HDR_H);
  } catch {
    const hc = document.createElement("canvas");
    hc.width = W; hc.height = HDR_H;
    drawShopHeader(hc.getContext("2d")!, W, HDR_H);
    ctx.drawImage(hc, 0, 0);
  }
  ctx.fillStyle = "#C41E3A"; ctx.fillRect(0, HDR_H, W, 4);

  // ── 2. Layout constants ─────────────────────────────────────────────────────
  const BODY_TOP = HDR_H + 4;
  const STRIP_H  = 170;
  const BODY_H   = H - BODY_TOP - STRIP_H;
  const LEFT_W   = 340;
  const RIGHT_X  = LEFT_W + 10;
  const RIGHT_W  = W - RIGHT_X - 8;

  // ── 3. Left panel — product image ───────────────────────────────────────────
  ctx.fillStyle = "#f9f9f9";
  ctx.fillRect(0, BODY_TOP, LEFT_W, BODY_H);

  // Subtle decorative ellipse behind product
  ctx.save(); ctx.globalAlpha = 0.15; ctx.fillStyle = "#e0e0e0";
  ctx.beginPath();
  ctx.ellipse(LEFT_W * 0.5, BODY_TOP + BODY_H * 0.45, LEFT_W * 0.38, BODY_H * 0.42, 0.2, 0, Math.PI * 2);
  ctx.fill(); ctx.globalAlpha = 1; ctx.restore();

  try {
    const prodImg = await loadImg(productImgSrc);
    const maxW = LEFT_W - 28, maxH = BODY_H - 28;
    const scale = Math.min(maxW / prodImg.width, maxH / prodImg.height);
    const dw = prodImg.width * scale, dh = prodImg.height * scale;
    ctx.shadowColor = "rgba(0,0,0,0.12)"; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    ctx.drawImage(prodImg, (LEFT_W - dw) / 2, BODY_TOP + (BODY_H - dh) / 2, dw, dh);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  } catch {
    ctx.fillStyle = "#ccc"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center";
    ctx.fillText("Product Image", LEFT_W / 2, BODY_TOP + BODY_H / 2);
  }

  ctx.fillStyle = "#e0e0e0"; ctx.fillRect(LEFT_W, BODY_TOP, 2, BODY_H);

  // ── 4. Right panel ──────────────────────────────────────────────────────────
  ctx.textAlign = "left";
  let ry = BODY_TOP + 18;

  // Brand name — large italic red serif (like "Solingen" in reference)
  let bSz = Math.round(W * 0.072);
  do {
    ctx.font = `italic 900 ${bSz}px Georgia, 'Times New Roman', serif`;
    bSz -= 1;
  } while (ctx.measureText(info.brandName).width > RIGHT_W && bSz > 20);
  ctx.fillStyle = "#CC1133";
  ctx.shadowColor = "rgba(180,0,40,0.15)"; ctx.shadowBlur = 3;
  ctx.fillText(info.brandName, RIGHT_X, ry + bSz + 2);
  ctx.shadowBlur = 0;
  ry += bSz + 8;

  // "PROFESSIONELLE QUALITAT" caption
  const qualSz = Math.round(W * 0.019);
  ctx.font = `italic ${qualSz}px Arial`; ctx.fillStyle = "#888888";
  ctx.fillText("PROFESSIONELLE QUALITAT", RIGHT_X, ry + qualSz);
  ry += qualSz + 10;

  // Thin red rule
  ctx.strokeStyle = "#CC1133"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(RIGHT_X, ry); ctx.lineTo(RIGHT_X + RIGHT_W, ry); ctx.stroke();
  ry += 10;

  // Product name banner — dark red rounded rect
  const bannerH = Math.round(W * 0.058);
  const bannerGrad = ctx.createLinearGradient(RIGHT_X, ry, RIGHT_X + RIGHT_W, ry);
  bannerGrad.addColorStop(0, "#9A0020"); bannerGrad.addColorStop(0.5, "#CC1133"); bannerGrad.addColorStop(1, "#9A0020");
  ctx.fillStyle = bannerGrad; roundRect(ctx, RIGHT_X, ry, RIGHT_W, bannerH, 6); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
  let nSz = Math.round(W * 0.035);
  const nameStr = info.productName.toUpperCase();
  do { ctx.font = `bold ${nSz}px Arial`; nSz--; }
  while (ctx.measureText(nameStr).width > RIGHT_W - 20 && nSz > 12);
  ctx.fillText(nameStr, RIGHT_X + RIGHT_W / 2, ry + bannerH * 0.68);
  ctx.textAlign = "left"; ry += bannerH + 10;

  // Tagline — italic serif
  let tSz = Math.round(W * 0.027);
  const tagStr = info.tagline.length > 42 ? info.tagline.substring(0, 41) + "..." : info.tagline;
  do { ctx.font = `italic ${tSz}px Georgia, serif`; tSz--; }
  while (ctx.measureText(tagStr).width > RIGHT_W && tSz > 13);
  ctx.fillStyle = "#222222"; ctx.fillText(tagStr, RIGHT_X, ry + tSz);
  ry += tSz + 16;

  // 4 feature rows — circle icon + bold title + gray subtitle
  const featTSz = Math.round(W * 0.025);
  const featSSz = Math.round(W * 0.018);
  const circR   = Math.round(W * 0.034);
  const rowH    = circR * 2 + 2;

  for (let fi = 0; fi < Math.min(info.features.length, 4); fi++) {
    const feat = info.features[fi];
    const cy = ry + rowH / 2;
    // Circle
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#cccccc"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(RIGHT_X + circR, cy, circR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Icon
    ctx.strokeStyle = "#333333";
    drawFeatureIcon(ctx, ICON_TYPES[fi % 4], RIGHT_X + circR, cy, circR);
    // Title
    const titleX = RIGHT_X + circR * 2 + 12;
    const maxTW  = RIGHT_W - circR * 2 - 14;
    ctx.textAlign = "left"; ctx.font = `bold ${featTSz}px Arial`; ctx.fillStyle = "#111111";
    // Wrap title to 2 lines
    const words = feat.title.split(" ");
    let l1 = "", l2 = "";
    for (const w of words) {
      if (ctx.measureText(l1 + " " + w).width < maxTW) l1 += (l1 ? " " : "") + w;
      else l2 += (l2 ? " " : "") + w;
    }
    if (l2) {
      ctx.fillText(l1, titleX, cy - featSSz * 0.4);
      ctx.font = `bold ${Math.round(featTSz * 0.85)}px Arial`;
      ctx.fillText(l2.length > 24 ? l2.substring(0, 23) + "..." : l2, titleX, cy - featSSz * 0.4 + featTSz);
    } else {
      ctx.fillText(l1, titleX, cy + featTSz * 0.3);
    }
    // Subtitle
    ctx.font = `${featSSz}px Arial`; ctx.fillStyle = "#888888";
    const subStr = feat.subtitle.length > 30 ? feat.subtitle.substring(0, 29) + "..." : feat.subtitle;
    ctx.fillText(subStr, titleX, cy + (l2 ? featTSz * 0.9 : featTSz * 0.55) + featSSz + 1);
    ry += rowH + 10;
  }

  // Price box — black rounded rect
  const priceBoxH = Math.round(W * 0.108);
  const priceBoxY = BODY_TOP + BODY_H - priceBoxH - 8;
  ctx.fillStyle = "#1a1a1a"; roundRect(ctx, RIGHT_X, priceBoxY, RIGHT_W, priceBoxH, 14); ctx.fill();
  const priceSz = Math.round(priceBoxH * 0.65);
  ctx.font = `900 ${priceSz}px Arial`; ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
  ctx.fillText(`\u20b9${price}`, RIGHT_X + RIGHT_W / 2, priceBoxY + priceBoxH * 0.73);

  // ── 5. Bottom strip — "HOW TO USE" with 3 AI-generated photo tiles ──────────
  const STRIP_Y = H - STRIP_H;
  const LABEL_H = 36;
  const TILE_H  = STRIP_H - LABEL_H - 4;
  const TILE_W  = Math.floor(W / 3);

  ctx.fillStyle = "#f5f5f5"; ctx.fillRect(0, STRIP_Y, W, STRIP_H);
  ctx.fillStyle = "#CC1133"; ctx.fillRect(0, STRIP_Y, W, 3);

  for (let i = 0; i < 3; i++) {
    const tx = i * TILE_W;
    const ty = STRIP_Y + 3;
    if (i > 0) { ctx.fillStyle = "#dddddd"; ctx.fillRect(tx, ty, 1, TILE_H + LABEL_H); }

    const imgSrc = howToUseImages?.[i];
    if (imgSrc) {
      try {
        const tImg = await loadImg(imgSrc);
        const ta = TILE_W / TILE_H, ia = tImg.width / tImg.height;
        let sx = 0, sy = 0, sw = tImg.width, sh = tImg.height;
        if (ia > ta) { sw = Math.round(tImg.height * ta); sx = Math.round((tImg.width - sw) / 2); }
        else { sh = Math.round(tImg.width / ta); sy = Math.round((tImg.height - sh) / 2); }
        ctx.drawImage(tImg, sx, sy, sw, sh, tx, ty, TILE_W, TILE_H);
      } catch {
        // placeholder
        ctx.fillStyle = "#e8e8e8"; ctx.fillRect(tx, ty, TILE_W, TILE_H);
        ctx.fillStyle = "#aaa"; ctx.font = "bold 11px Arial"; ctx.textAlign = "center";
        ctx.fillText(`Step ${i + 1}`, tx + TILE_W / 2, ty + TILE_H / 2);
      }
    } else {
      // Gradient placeholder with number circle
      const ph = ctx.createLinearGradient(tx, ty, tx, ty + TILE_H);
      ph.addColorStop(0, "#ececec"); ph.addColorStop(1, "#d8d8d8");
      ctx.fillStyle = ph; ctx.fillRect(tx, ty, TILE_W, TILE_H);
      const pcx = tx + TILE_W / 2, pcy = ty + TILE_H / 2;
      ctx.fillStyle = "#CC1133"; ctx.beginPath(); ctx.arc(pcx, pcy, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 22px Arial"; ctx.textAlign = "center";
      ctx.fillText(String(i + 1), pcx, pcy + 8);
    }

    // White label bar
    ctx.fillStyle = "#ffffff"; ctx.fillRect(tx, ty + TILE_H, TILE_W, LABEL_H);
    const genericSteps = ["Prepare", "Apply", "Finish"];
    const stepLabels = info.bottomLabels.length >= 3 ? info.bottomLabels : genericSteps;
    let lbl = stepLabels[i] || genericSteps[i];
    if (lbl.toLowerCase() === info.brandName.toLowerCase() ||
        lbl.toLowerCase() === info.productName.toLowerCase()) lbl = genericSteps[i];
    const lblSz = Math.round(LABEL_H * 0.42);
    ctx.font = `bold ${lblSz}px Arial`; ctx.fillStyle = "#222222"; ctx.textAlign = "center";
    while (ctx.measureText(lbl).width > TILE_W - 10 && lbl.length > 4) lbl = lbl.slice(0, -1);
    ctx.fillText(lbl, tx + TILE_W / 2, ty + TILE_H + LABEL_H * 0.68);
  }

  ctx.fillStyle = "#CC1133"; ctx.fillRect(0, H - 2, W, 2);
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function CardMakerPage() {
  const fileRef  = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [rawPreview, setRawPreview]   = useState("");
  const [bgRemovedSrc, setBgRemovedSrc] = useState("");
  const [price, setPrice]             = useState("");
  const [aiInfo, setAiInfo]           = useState<AIProductInfo | null>(null);

  const [step, setStep]             = useState<"upload"|"processing"|"editing"|"done">("upload");
  const [bgStatus, setBgStatus]     = useState<"pending"|"loading"|"done"|"error">("pending");
  const [aiStatus, setAiStatus]     = useState<"pending"|"loading"|"done"|"error">("pending");
  const [howToImgStatus, setHowToImgStatus] = useState<"pending"|"loading"|"done"|"error">("pending");
  const [renderingCard, setRenderingCard] = useState(false);
  const [cardReady, setCardReady]   = useState(false);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [error, setError]           = useState("");

  const [editBrand, setEditBrand]     = useState("");
  const [editName, setEditName]       = useState("");
  const [editTagline, setEditTagline] = useState("");
  const [editFeatures, setEditFeatures] = useState<{ icon: string; title: string; subtitle: string }[]>([]);
  const [editLabels, setEditLabels]   = useState<string[]>([]);
  const [howToUseImages, setHowToUseImages] = useState<(string | null)[]>([null, null, null]);

  useEffect(() => {
    if (aiInfo) {
      setEditBrand(aiInfo.brandName);
      setEditName(aiInfo.productName);
      setEditTagline(aiInfo.tagline);
      setEditFeatures(aiInfo.features);
      setEditLabels(aiInfo.bottomLabels);
    }
  }, [aiInfo]);

  // ── Generate "How to Use" images via Gemini ───────────────────────────────
  const generateHowToImages = useCallback(async (info: AIProductInfo) => {
    setHowToImgStatus("loading");
    try {
      const res = await fetch("/api/admin/generate-howto-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: info.productName,
          category: "Beauty Product",
          steps: info.bottomLabels.length >= 3 ? info.bottomLabels : ["Prepare", "Apply", "Finish"],
        }),
      });
      const json = await res.json();
      if (json.success && json.images) {
        setHowToUseImages(json.images);
        setHowToImgStatus("done");
      } else {
        setHowToImgStatus("error");
      }
    } catch {
      setHowToImgStatus("error");
    }
  }, []);

  // ── Generate card ─────────────────────────────────────────────────────────
  const generateCard = useCallback(async (
    info: AIProductInfo, bgSrc: string, priceVal: string, htImages: (string | null)[],
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRenderingCard(true);
    try {
      await drawCard(canvas, null, bgSrc, info, priceVal, htImages);
      setCardReady(true);
      setDownloadUrl(canvas.toDataURL("image/png", 1.0));
    } catch (e) {
      setError("Card generation failed: " + (e instanceof Error ? e.message : "unknown"));
    }
    setRenderingCard(false);
  }, []);

  // ── Main flow ─────────────────────────────────────────────────────────────
  const handleFileSelect = useCallback(async (file: File) => {
    setError(""); setCardReady(false); setDownloadUrl(""); setAiInfo(null);
    setBgRemovedSrc(""); setRawPreview(URL.createObjectURL(file));
    setStep("processing"); setBgStatus("pending"); setAiStatus("pending");
    setHowToImgStatus("pending"); setHowToUseImages([null, null, null]);

    try {
      const { base64, mimeType } = await resizeImage(file, 1024);
      setBgStatus("loading"); setAiStatus("loading");

      const [bgSrc, info] = await Promise.all([
        removeBgHF(base64, mimeType)
          .then((src) => { setBgStatus("done"); return src; })
          .catch(() => { setBgStatus("error"); return `data:${mimeType};base64,${base64}`; }),
        analyzeWithAI(base64, mimeType)
          .then((i) => { setAiStatus("done"); return i; })
          .catch(() => {
            setAiStatus("error");
            return {
              productName: "Product",
              brandName: "Brand",
              tagline: "Professional Quality Product",
              features: [
                { icon: "", title: "Premium Quality", subtitle: "Best in Class" },
                { icon: "", title: "Long Lasting", subtitle: "Durable Material" },
                { icon: "", title: "Easy to Use", subtitle: "Simple Application" },
                { icon: "", title: "Safe Formula", subtitle: "Dermatologist Tested" },
              ],
              bottomLabels: ["Prepare", "Apply", "Finish"],
            };
          }),
      ]);

      setBgRemovedSrc(bgSrc);
      setAiInfo(info);
      setStep("editing");
      // Generate how-to-use photos in background
      generateHowToImages(info);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Processing failed");
      setStep("upload");
    }
  }, [generateHowToImages]);

  const handleGenerate = async () => {
    if (!price) { setError("Price daalna zaroori hai."); return; }
    setError("");
    const info: AIProductInfo = {
      productName: editName, brandName: editBrand,
      tagline: editTagline, features: editFeatures, bottomLabels: editLabels,
    };
    await generateCard(info, bgRemovedSrc || rawPreview, price, howToUseImages);
    setStep("done");
  };

  const reset = () => {
    if (rawPreview) URL.revokeObjectURL(rawPreview);
    setRawPreview(""); setBgRemovedSrc(""); setAiInfo(null);
    setPrice(""); setCardReady(false); setDownloadUrl(""); setError("");
    setHowToUseImages([null, null, null]);
    setStep("upload"); setBgStatus("pending"); setAiStatus("pending"); setHowToImgStatus("pending");
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <FiImage className="text-brand-primary" /> Product Card Maker
        </h1>
        <p className="text-gray-500 text-sm mt-1">Raw photo &rarr; BG Remove &rarr; AI Analysis &rarr; Gemini How-to-Use Photos &rarr; Branded Card</p>
        <div className="mt-2 inline-flex items-center gap-1.5 bg-green-50 border border-green-200 text-green-700 text-xs font-semibold px-3 py-1 rounded-full">
          <FiCheck size={11} /> BRIA RMBG-2.0 + Gemini AI &middot; Free
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 mb-5 text-sm flex gap-2 items-start">
          <FiAlertCircle size={14} className="mt-0.5 flex-shrink-0" /> {error}
          <button onClick={() => setError("")} className="ml-auto"><FiX size={13} /></button>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* LEFT */}
        <div className="space-y-4">
          {step === "upload" && (
            <div onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-brand-accent hover:border-brand-primary rounded-2xl p-10 text-center cursor-pointer hover:bg-brand-light transition-all group">
              <div className="w-16 h-16 rounded-full bg-brand-light border-2 border-brand-accent flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <FiUpload size={28} className="text-brand-primary" />
              </div>
              <p className="font-bold text-gray-700 text-lg mb-1">Product Photo Upload Karo</p>
              <p className="text-gray-400 text-sm">Koi bhi raw photo &mdash; hand, shelf, box, blister pack</p>
              <p className="text-gray-400 text-xs mt-2">JPG / PNG &middot; Drag &amp; drop or click</p>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }} />

          {rawPreview && (
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <span className="font-semibold text-sm text-gray-700">Original Photo</span>
                <button onClick={reset} className="text-gray-400 hover:text-red-500"><FiX size={16} /></button>
              </div>
              <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-gray-50">
                <Image src={rawPreview} alt="raw" fill className="object-contain" unoptimized />
              </div>
              <div className="mt-3 space-y-2.5">
                <StatusRow label="Background Remove (BRIA RMBG-2.0)" state={bgStatus} />
                <StatusRow label="AI Product Details (Gemini)" state={aiStatus} />
                <StatusRow
                  label={
                    howToImgStatus === "done" ? "How-to-Use Photos Generated (Gemini)" :
                    howToImgStatus === "error" ? "How-to-Use: placeholder tiles use honge" :
                    "How-to-Use Photos Generate ho rahi hain..."
                  }
                  state={howToImgStatus === "done" ? "done" : howToImgStatus === "error" ? "error" : howToImgStatus === "loading" ? "loading" : "pending"}
                />
              </div>
            </div>
          )}

          {bgRemovedSrc && bgStatus === "done" && (
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-green-100">
              <p className="font-semibold text-sm text-green-700 mb-2 flex items-center gap-1.5">
                <FiCheck size={13} /> Background Hata Diya ✅
              </p>
              <div className="relative w-full aspect-square rounded-xl overflow-hidden"
                style={{ background: "repeating-conic-gradient(#e5e7eb 0% 25%,white 0% 50%) 0 0/20px 20px" }}>
                <Image src={bgRemovedSrc} alt="bg removed" fill className="object-contain" unoptimized />
              </div>
            </div>
          )}

          {(step === "editing" || step === "done") && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 space-y-4">
              <h3 className="font-bold text-gray-700 flex items-center gap-2">
                <FiZap className="text-brand-primary" /> Card Details Edit Karo
              </h3>

              <div className="bg-brand-light rounded-xl p-3 border border-brand-accent">
                <label className="text-xs font-bold text-brand-primary uppercase tracking-wide mb-1 block">&#8377; Price *</label>
                <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 389"
                  className="w-full bg-transparent text-2xl font-black text-gray-800 outline-none text-center tracking-widest border-none" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Brand</label>
                  <input value={editBrand} onChange={(e) => setEditBrand(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-brand-primary outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Tagline</label>
                  <input value={editTagline} onChange={(e) => setEditTagline(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-brand-primary outline-none" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1 block">Product Name</label>
                <input value={editName} onChange={(e) => setEditName(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-brand-primary outline-none" />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">Features (4)</label>
                <div className="space-y-2">
                  {editFeatures.map((f, i) => (
                    <div key={i} className="flex gap-1.5 items-center">
                      <input value={f.title}
                        onChange={(e) => { const n = [...editFeatures]; n[i] = { ...n[i], title: e.target.value }; setEditFeatures(n); }}
                        className="flex-1 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:border-brand-primary outline-none" placeholder="Feature title" />
                      <input value={f.subtitle}
                        onChange={(e) => { const n = [...editFeatures]; n[i] = { ...n[i], subtitle: e.target.value }; setEditFeatures(n); }}
                        className="w-28 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-400 focus:border-brand-primary outline-none" placeholder="Subtitle" />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">How to Use Labels (3 Steps)</label>
                <div className="flex gap-2">
                  {(editLabels.length >= 3 ? editLabels : ["","",""]).map((l, i) => (
                    <input key={i} value={l} placeholder={`Step ${i + 1}`}
                      onChange={(e) => { const nl = [...(editLabels.length >= 3 ? editLabels : ["","",""])]; nl[i] = e.target.value; setEditLabels(nl); }}
                      className="flex-1 border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-center focus:border-brand-primary outline-none" />
                  ))}
                </div>
                <p className="text-[10px] text-gray-400 mt-1">e.g. &ldquo;Remove Cuticles&rdquo; &middot; &ldquo;Clean Nails&rdquo; &middot; &ldquo;Professional Finish&rdquo;</p>
              </div>

              <button onClick={handleGenerate} disabled={!price || renderingCard}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white disabled:opacity-50 transition-all"
                style={{ background: "linear-gradient(135deg,#C41E3A,#8B0000)" }}>
                {renderingCard
                  ? <><FiRefreshCw className="animate-spin" size={15} /> Card Ban Raha Hai...</>
                  : <><FiZap size={15} /> {cardReady ? "Dobara Banao" : "Card Banao"}</>}
              </button>
            </div>
          )}

          {step === "processing" && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <label className="text-sm font-semibold text-gray-700 block mb-2">Price Enter Karo (AI kaam kar raha hai) &#8377;</label>
              <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 389"
                className="w-full border-2 border-brand-accent rounded-xl px-4 py-3 text-2xl font-black text-center focus:border-brand-primary outline-none tracking-widest" />
            </div>
          )}
        </div>

        {/* RIGHT — canvas preview */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold text-sm text-gray-700">Card Preview</span>
              {cardReady && (
                <a href={downloadUrl} download={`${editName || "product"}-shreeambika.png`}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-sm font-bold"
                  style={{ background: "#25D366" }}>
                  <FiDownload size={14} /> Download
                </a>
              )}
            </div>
            <div className="rounded-xl overflow-hidden border border-gray-100 bg-gray-50 flex items-center justify-center min-h-[380px]">
              <canvas ref={canvasRef} className="w-full h-auto"
                style={{ maxWidth: "100%", display: cardReady ? "block" : "none" }} />
              {!cardReady && (
                <div className="text-center text-gray-300 py-16">
                  <FiImage size={44} className="mx-auto mb-3" />
                  <p className="text-sm font-medium">Card Preview</p>
                  <p className="text-xs mt-1">Photo upload &rarr; Price &rarr; Card Banao</p>
                </div>
              )}
            </div>
            {cardReady && (
              <div className="mt-3 p-3 bg-green-50 rounded-xl text-xs text-green-700">
                <p className="font-bold">&#10003; Card Ready &mdash; 780&times;1040px</p>
                <p>WhatsApp, Instagram, Facebook &mdash; sab jagah perfect</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusRow({ label, state }: { label: string; state: "pending"|"loading"|"done"|"error" }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
        state === "done" ? "bg-green-100" : state === "loading" ? "bg-yellow-100" : state === "error" ? "bg-red-100" : "bg-gray-100"
      }`}>
        {state === "done" && <FiCheck size={11} className="text-green-500" />}
        {state === "loading" && <div className="w-3 h-3 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />}
        {state === "error" && <FiX size={11} className="text-red-400" />}
        {state === "pending" && <div className="w-2 h-2 rounded-full bg-gray-300" />}
      </div>
      <span className={`text-xs ${
        state === "done" ? "text-green-600 font-semibold" : state === "loading" ? "text-yellow-600 font-semibold" : state === "error" ? "text-red-500" : "text-gray-400"
      }`}>{label}</span>
    </div>
  );
}
