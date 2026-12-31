import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { resolveCredentials } from "./db";
import { readStorageFile, saveBuffer } from "./storage";
import { getSupabaseConfig } from "./supabase";
import type {
  BrandSettingsRow,
  CreativeBrief,
  CreativeFormat,
  DestinationType,
  GenerationSource,
  KidModel,
  MediaEngine,
  Product,
  ReferenceSample,
} from "./types";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxChars) {
      current = (current + " " + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

async function buildSimulatedFlatSvg(params: {
  product: Product;
  brief: CreativeBrief;
  format: CreativeFormat;
  destination: DestinationType;
  engine: MediaEngine;
  referenceSample?: ReferenceSample | null;
  kidModel?: KidModel | null;
}): Promise<string> {
  const { product, brief, format, destination, engine, referenceSample, kidModel } = params;
  const width = format === "REEL_VIDEO" ? 720 : 800;
  const height = format === "REEL_VIDEO" ? 1280 : 1000;

  let embeddedProductImg = "";
  try {
    const file = await readStorageFile(product.image_path);
    if (file.mimeType.startsWith("image/") && file.mimeType !== "image/svg+xml") {
      embeddedProductImg = `data:${file.mimeType};base64,${file.buffer.toString("base64")}`;
    }
  } catch {
    embeddedProductImg = "";
  }

  let embeddedRefImg = "";
  if (referenceSample?.image_path) {
    try {
      const rFile = await readStorageFile(referenceSample.image_path);
      if (rFile.mimeType.startsWith("image/") && rFile.mimeType !== "image/svg+xml") {
        embeddedRefImg = `data:${rFile.mimeType};base64,${rFile.buffer.toString("base64")}`;
      }
    } catch {
      embeddedRefImg = "";
    }
  }

  const hookLines = wrapText(brief.hook, 32);
  const engineLabel =
    engine === "HIGGSFIELD" ? "HIGGSFIELD (SIM)" : "NANO BANANA 3 (SIM)";
  const destText =
    destination === "WHATSAPP"
      ? "WHATSAPP"
      : destination === "WEBSITE"
        ? "SHOP NOW"
        : "IG DM";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <clipPath id="imgClip">
      <rect x="32" y="88" width="${width - 64}" height="${height - 320}" rx="12" />
    </clipPath>
    <clipPath id="refClip">
      <rect x="${width - 178}" y="108" width="126" height="162" rx="8" />
    </clipPath>
  </defs>
  <rect width="${width}" height="${height}" fill="#111114" />
  <rect x="32" y="88" width="${width - 64}" height="${height - 320}" rx="12" fill="#18181d" stroke="#2a2a33" stroke-width="1.5" />
  ${embeddedProductImg
      ? `<image href="${embeddedProductImg}" x="32" y="88" width="${width - 64}" height="${height - 320}" preserveAspectRatio="xMidYMid slice" clip-path="url(#imgClip)" />`
      : `<text x="${width / 2}" y="${height / 2 - 40}" fill="#a1a1aa" font-family="Arial, sans-serif" font-size="28" text-anchor="middle">${escapeXml(product.name)}</text>`
    }
  <rect x="32" y="${height - 460}" width="${width - 64}" height="228" fill="rgba(9,9,11,0.82)" />
  ${embeddedRefImg
      ? `<rect x="${width - 180}" y="106" width="130" height="166" rx="10" fill="#09090b" stroke="#ffffff" stroke-width="2" />
         <image href="${embeddedRefImg}" x="${width - 178}" y="108" width="126" height="162" preserveAspectRatio="xMidYMid slice" clip-path="url(#refClip)" />
         <rect x="${width - 172}" y="242" width="114" height="22" rx="4" fill="#09090b" />
         <text x="${width - 115}" y="257" fill="#f4f4f5" font-family="monospace" font-size="10" text-anchor="middle">REF SAMPLE</text>`
      : ""
    }
  <rect x="32" y="28" width="235" height="36" rx="6" fill="#18181d" stroke="#30303a" stroke-width="1" />
  <text x="150" y="51" fill="#e4e4e7" font-family="monospace" font-size="13" font-weight="bold" text-anchor="middle">${engineLabel}</text>
  <rect x="${width - 160}" y="28" width="128" height="36" rx="6" fill="#10b981" fill-opacity="0.16" stroke="#10b981" stroke-width="1" />
  <text x="${width - 96}" y="51" fill="#6ee7b7" font-family="monospace" font-size="13" font-weight="bold" text-anchor="middle">${destText}</text>
  <text x="56" y="${height - 420}" fill="#a1a1aa" font-family="monospace" font-size="14">${escapeXml((brief.ugcType || "UGC").replace(/_/g, " "))} • ${escapeXml(brief.angle.toUpperCase())}</text>
  ${hookLines
      .map(
        (line, idx) =>
          `<text x="56" y="${height - 372 + idx * 42}" fill="#ffffff" font-family="Arial, sans-serif" font-size="30" font-weight="bold">${escapeXml(line)}</text>`
      )
      .join("\n  ")}
  <rect x="32" y="${height - 196}" width="${width - 64}" height="164" rx="12" fill="#16161b" stroke="#27272f" stroke-width="1" />
  <text x="56" y="${height - 152}" fill="#ffffff" font-family="Arial, sans-serif" font-size="24" font-weight="bold">${escapeXml(product.name)} • ${escapeXml(product.price_display)}</text>
  <text x="56" y="${height - 114}" fill="#34d399" font-family="Arial, sans-serif" font-size="18" font-weight="bold">${escapeXml(brief.headline)}</text>
  <text x="56" y="${height - 70}" fill="#71717a" font-family="monospace" font-size="13">${kidModel ? `KID MODEL REF: ${escapeXml(kidModel.name)} • ` : ""}${referenceSample ? `Style DNA: ${escapeXml(referenceSample.title.slice(0, 38))}` : "Connect Gemini or Higgsfield key in Connections for real render"}</text>
</svg>`;
}

async function uploadFileToHiggsfield(
  baseUrl: string,
  apiKey: string,
  localRelPath: string
): Promise<string> {
  if (/^https?:\/\//i.test(localRelPath)) {
    return localRelPath;
  }

  // Fast & reliable path: files saved in Supabase Storage already have a public CDN URL
  // that Higgsfield can fetch directly (avoids pre-signed S3 PUT 403 errors).
  const sbCfg = getSupabaseConfig();
  const sbBucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "julz-media";
  if (sbCfg.url && sbBucket) {
    const cleanRel = localRelPath.replace(/^\/+/, "");
    const publicUrl = `${sbCfg.url.replace(/\/+$/, "")}/storage/v1/object/public/${sbBucket}/${cleanRel}`;
    try {
      const head = await fetch(publicUrl, { method: "HEAD" });
      if (head.ok) return publicUrl;
    } catch {
      // fall through to Higgsfield upload URL
    }
  }

  const file = await readStorageFile(localRelPath);
  const res = await fetch(`${baseUrl}/files/generate-upload-url`, {
    method: "POST",
    headers: {
      Authorization: `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      content_type: file.mimeType,
      filename: localRelPath.split("/").pop() || "asset.png",
    }),
  });

  const meta = (await res.json()) as {
    upload_url?: string;
    public_url?: string;
    file_url?: string;
    error?: string;
  };
  if (!res.ok || !meta.upload_url) {
    throw new Error(
      `Higgsfield upload URL error (${res.status}): ${meta.error || "No upload_url returned"}`
    );
  }

  // IMPORTANT: Omit Authorization header when PUTting directly to pre-signed storage URL
  const putRes = await fetch(meta.upload_url, {
    method: "PUT",
    headers: { "Content-Type": file.mimeType },
    body: new Uint8Array(file.buffer),
  });
  if (!putRes.ok) {
    throw new Error(`Higgsfield binary upload failed (HTTP ${putRes.status})`);
  }

  return meta.public_url || meta.file_url || meta.upload_url.split("?")[0];
}

async function pollHiggsfieldJob(
  baseUrl: string,
  apiKey: string,
  statusUrl: string,
  maxWaitMs = 5 * 60 * 1000
): Promise<{ outputUrl: string }> {
  const started = Date.now();
  while (Date.now() - started < maxWaitMs) {
    await new Promise((r) => setTimeout(r, 4000));
    const res = await fetch(statusUrl, {
      headers: { Authorization: `Key ${apiKey}` },
    });
    const data = (await res.json()) as {
      status?: string;
      images?: Array<{ url?: string }>;
      videos?: Array<{ url?: string }>;
      video?: { url?: string };
      output?: {
        url?: string;
        images?: Array<{ url?: string }>;
        video?: { url?: string };
      };
      error?: string;
    };
    const st = (data.status || "").toLowerCase();
    if (st === "completed" || st === "succeeded") {
      const url =
        data.video?.url ||
        data.videos?.[0]?.url ||
        data.output?.video?.url ||
        data.images?.[0]?.url ||
        data.output?.url ||
        data.output?.images?.[0]?.url;
      if (!url) {
        throw new Error("Higgsfield job completed without returning an output URL.");
      }
      return { outputUrl: url };
    }
    if (
      st === "failed" ||
      st === "canceled" ||
      st === "cancelled" ||
      st === "nsfw" ||
      st === "error"
    ) {
      throw new Error(`Higgsfield job ${st}: ${data.error || "Unknown error"}`);
    }
  }
  throw new Error(`Higgsfield job timed out (${baseUrl}).`);
}

export async function generateStaticUgcImage(params: {
  settings: BrandSettingsRow;
  product: Product;
  brief: CreativeBrief;
  format: CreativeFormat;
  destination: DestinationType;
  engine: MediaEngine;
  referenceSample?: ReferenceSample | null;
  kidModel?: KidModel | null;
}): Promise<{ imagePath: string; source: GenerationSource }> {
  const { settings, product, brief, format, destination, engine, referenceSample, kidModel } =
    params;
  const creds = resolveCredentials(settings);
  const aspectRatio = format === "REEL_VIDEO" ? "9:16" : "4:5";

  // Enhance prompt with strict Children-Only Commercial Guardrail + Kid Model + Reference DNA
  const ageLabel =
    product.age_group === "BABY"
      ? "baby / infant (0–24 months)"
      : product.age_group === "TODDLER"
        ? "toddler (1–4 years old)"
        : product.age_group === "PRETEEN"
          ? "child (8–12 years old)"
          : "young child (3–7 years old)";
  const genderLabel =
    product.gender === "BOYS"
      ? "boy"
      : product.gender === "GIRLS"
        ? "girl"
        : "child";

  const kidsOnlyGuardrail = `EXACT STORE PRODUCT COMMERCIAL AD (Zara Kids / Next Kids / Pinterest quality): Feature a joyful Nigerian ${genderLabel} (${ageLabel}) wearing the EXACT children's item shown in the reference store photo ("${product.name}", ${product.category}). STRICT COLOR & FABRIC FIDELITY: Match the EXACT color shade, saturation, fabric weight, and thickness of the store photo — NOT thicker, NOT bulkier, NOT lighter, NOT darker, NOT washed out, and keep every print, pattern, button, collar, sleeve length, and cut 100% identical so shoppers receive the exact item they see. Neutral true-to-life studio daylight (NO color-grading filter or over-exposure that shifts garment color). CHILDREN'S CLOTHING ONLY — NEVER adult models. Crisp commercial photography, zero text overlays, zero watermarks.`;

  const conditionedPrompt = `${kidsOnlyGuardrail}\n\n${brief.imagePrompt}`;

  // ENGINE 0 (Primary): Meta Muse Image 2 (muse-image-2.0) — auto-falls back to Higgsfield AI -> Gemini Nano Banana 3
  if (engine === "META_MUSE" && creds.metaAiApiKey) {
    try {
      const size = aspectRatio === "9:16" ? "1024x1792" : "1024x1280";
      const res = await fetch(`${creds.metaAiBaseUrl}/images/generations`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.metaAiApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: creds.metaImageModel,
          prompt: conditionedPrompt,
          n: 1,
          size,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        data?: Array<{ url?: string; b64_json?: string }>;
        error?: { message?: string } | string;
      };
      const first = data.data?.[0];
      if (!res.ok || (!first?.url && !first?.b64_json)) {
        const msg =
          typeof data.error === "string"
            ? data.error
            : data.error?.message || `HTTP ${res.status}`;
        throw new Error(`Meta Muse Image 2 failed: ${msg}`);
      }

      let buffer: Buffer;
      if (first.b64_json) {
        buffer = Buffer.from(first.b64_json, "base64");
      } else {
        const dl = await fetch(first.url!);
        if (!dl.ok) {
          throw new Error(`Failed to download Meta Muse Image 2 (HTTP ${dl.status})`);
        }
        buffer = Buffer.from(await dl.arrayBuffer());
      }

      const saved = await saveBuffer(
        "creatives/images",
        `julz-${product.id}-${format.toLowerCase()}.png`,
        buffer
      );
      return { imagePath: saved, source: "META_MUSE_IMAGE" };
    } catch (err) {
      if (creds.higgsfieldApiKey || creds.geminiApiKey) {
        console.warn(
          "[Media] Meta Muse Image 2 failed, falling back:",
          err instanceof Error ? err.message : err
        );
      } else {
        throw err;
      }
    }
  }

  // ENGINE 1 (Secondary / Fallback from Meta Muse): Higgsfield Soul v2 Image-to-Image conditioned on the EXACT website product photo
  let higgsfieldImageError: string | null = null;
  if ((engine === "HIGGSFIELD" || engine === "META_MUSE") && creds.higgsfieldApiKey) {
    try {
      let productPublicUrl: string | undefined;
      try {
        productPublicUrl = await uploadFileToHiggsfield(
          creds.higgsfieldBaseUrl,
          creds.higgsfieldApiKey,
          product.image_path
        );
      } catch {
        productPublicUrl = undefined;
      }

      const configuredModel = creds.higgsfieldImageModel.replace(/^\/+/, "");
      const isSoulModel = configuredModel.toLowerCase().includes("soul");
      // When we have the website product photo URL and are on Soul v2, use soul/v2/image-to-image
      // so the commercial child model wears the EXACT garment from www.julzkiddies.com!
      const cleanModel =
        productPublicUrl && isSoulModel && !configuredModel.includes("image-to-image")
          ? "higgsfield-ai/soul/v2/image-to-image"
          : configuredModel;
      const endpoint = `${creds.higgsfieldBaseUrl}/${cleanModel}`;
      const higgsAspectRatio = format === "REEL_VIDEO" ? "9:16" : "3:4";
      const higgsPayload: Record<string, unknown> = {
        prompt: conditionedPrompt,
        aspect_ratio: higgsAspectRatio,
        resolution: isSoulModel ? "720p" : "1K",
        ...(productPublicUrl ? { image_url: productPublicUrl } : {}),
      };

      const submitRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Key ${creds.higgsfieldApiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify(higgsPayload),
      });

      const job = (await submitRes.json().catch(() => ({}))) as {
        request_id?: string;
        status_url?: string;
        error?: string;
        detail?: string;
      };
      if (!submitRes.ok || (!job.status_url && !job.request_id)) {
        const errDetail =
          job.error ||
          (typeof job.detail === "string" ? job.detail : job.detail ? JSON.stringify(job.detail) : "Unknown error");
        throw new Error(
          `Higgsfield image submit failed (${submitRes.status}): ${errDetail}`
        );
      }

      const statusUrl =
        job.status_url ||
        `${creds.higgsfieldBaseUrl}/requests/${job.request_id}/status`;
      const { outputUrl } = await pollHiggsfieldJob(
        creds.higgsfieldBaseUrl,
        creds.higgsfieldApiKey,
        statusUrl
      );

      const imgRes = await fetch(outputUrl);
      if (!imgRes.ok) {
        throw new Error(`Failed to download Higgsfield image (HTTP ${imgRes.status})`);
      }
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      const saved = await saveBuffer(
        "creatives/images",
        `julz-${product.id}-${format.toLowerCase()}.png`,
        buffer
      );
      return { imagePath: saved, source: "HIGGSFIELD_IMAGE" };
    } catch (err) {
      higgsfieldImageError = err instanceof Error ? err.message : String(err);
      if (creds.geminiApiKey) {
        console.warn(
          "[Media] Higgsfield image failed, falling back to Gemini Nano Banana 3:",
          higgsfieldImageError
        );
      } else {
        throw err;
      }
    }
  }

  // ENGINE 2: Nano Banana 3 / Nano Banana Pro (Gemini)
  if (creds.geminiApiKey) {
    const ai = new GoogleGenAI({ apiKey: creds.geminiApiKey });
    const parts: Array<Record<string, unknown>> = [];

    const prodFile = await readStorageFile(product.image_path);
    parts.push({
      inlineData: {
        mimeType: prodFile.mimeType.startsWith("image/")
          ? prodFile.mimeType
          : "image/png",
        data: prodFile.buffer.toString("base64"),
      },
    });

    // Multi-image conditioning with brand Kid Model photo if uploaded
    if (kidModel?.image_path) {
      try {
        const kmFile = await readStorageFile(kidModel.image_path);
        if (
          kmFile.mimeType.startsWith("image/") &&
          kmFile.mimeType !== "image/svg+xml"
        ) {
          parts.push({
            inlineData: {
              mimeType: kmFile.mimeType,
              data: kmFile.buffer.toString("base64"),
            },
          });
        }
      } catch {
        // skip if kid model photo unavailable
      }
    }

    // Multi-image conditioning with Pinterest reference sample if raster image exists
    if (referenceSample?.image_path) {
      try {
        const refFile = await readStorageFile(referenceSample.image_path);
        if (
          refFile.mimeType.startsWith("image/") &&
          refFile.mimeType !== "image/svg+xml"
        ) {
          parts.push({
            inlineData: {
              mimeType: refFile.mimeType,
              data: refFile.buffer.toString("base64"),
            },
          });
        }
      } catch {
        // skip if reference image unavailable
      }
    }

    parts.push({
      text:
        parts.length >= 2
          ? `Image 1 is the EXACT garment product to feature. Image 2 is the Pinterest visual style/pose/lighting reference. Generate an authentic smartphone UGC photo of a real model wearing the EXACT garment from Image 1 inside the pose, framing, and mood inspired by Image 2.\n\n${conditionedPrompt}`
          : conditionedPrompt,
    });

    let response;
    try {
      response = await ai.models.generateContent({
        model: creds.geminiImageModel,
        contents: [{ role: "user", parts }],
        config: {
          responseModalities: ["TEXT", "IMAGE"],
          imageConfig: {
            aspectRatio,
            imageSize: "1K",
          },
        },
      });
    } catch (gemErr) {
      const gemMsg = gemErr instanceof Error ? gemErr.message : String(gemErr);
      if (higgsfieldImageError) {
        throw new Error(
          `Image generation failed. Primary Higgsfield error: ${higgsfieldImageError} | Gemini fallback error: ${gemMsg}`
        );
      }
      throw gemErr;
    }

    for (const cand of response.candidates ?? []) {
      for (const part of cand.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || "image/png";
          const ext = mime.includes("jpeg")
            ? "jpg"
            : mime.includes("webp")
              ? "webp"
              : "png";
          const saved = await saveBuffer(
            "creatives/images",
            `julz-${product.id}-${format.toLowerCase()}.${ext}`,
            Buffer.from(part.inlineData.data, "base64")
          );
          const src: GenerationSource = creds.geminiImageModel
            .toLowerCase()
            .includes("nano-banana-3")
            ? "NANO_BANANA_3"
            : "NANO_BANANA_PRO";
          return { imagePath: saved, source: src };
        }
      }
    }

    throw new Error(
      `Model ${creds.geminiImageModel} returned no image bytes. Verify model ID in Connections.`
    );
  }

  // Fallback for Simulation mode without keys
  if (settings.execution_mode === "LIVE") {
    throw new Error(
      "No API key configured for Higgsfield AI (primary) or Gemini / Nano Banana 3 (fallback)."
    );
  }

  const svg = await buildSimulatedFlatSvg({
    product,
    brief,
    format,
    destination,
    engine,
    referenceSample,
    kidModel,
  });
  const saved = await saveBuffer(
    "creatives/images",
    `julz-draft-${product.id}-${format.toLowerCase()}.svg`,
    Buffer.from(svg, "utf8")
  );
  return { imagePath: saved, source: "SIMULATED" };
}

async function generateMetaMuseVideo(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  productId: number;
  videoPrompt: string;
}): Promise<{ videoPath: string; source: GenerationSource }> {
  const { baseUrl, apiKey, model, productId, videoPrompt } = params;
  const createRes = await fetch(`${baseUrl}/videos`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      prompt: videoPrompt,
      duration: 8,
      aspect_ratio: "9:16",
    }),
  });

  const job = (await createRes.json().catch(() => ({}))) as {
    id?: string;
    video_id?: string;
    error?: { message?: string } | string;
  };
  const videoId = job.video_id || job.id;
  if (!createRes.ok || !videoId) {
    const errMsg =
      typeof job.error === "string"
        ? job.error
        : job.error?.message || `HTTP ${createRes.status}`;
    throw new Error(`Meta Muse Video 2 submit failed: ${errMsg}`);
  }

  const started = Date.now();
  const maxWaitMs = 7 * 60 * 1000;
  let directUrl: string | undefined;

  while (Date.now() - started < maxWaitMs) {
    await new Promise((r) => setTimeout(r, 5000));
    const stRes = await fetch(`${baseUrl}/videos/${encodeURIComponent(videoId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const st = (await stRes.json().catch(() => ({}))) as {
      status?: string;
      url?: string;
      output?: { url?: string; video_url?: string };
      error?: { message?: string } | string;
    };
    const status = (st.status || "").toLowerCase();
    if (status === "completed" || status === "succeeded") {
      directUrl = st.url || st.output?.url || st.output?.video_url;
      break;
    }
    if (status === "failed" || status === "error" || status === "cancelled") {
      const errMsg =
        typeof st.error === "string" ? st.error : st.error?.message || status;
      throw new Error(`Meta Muse Video 2 job failed: ${errMsg}`);
    }
  }

  const downloadUrl =
    directUrl || `${baseUrl}/videos/${encodeURIComponent(videoId)}/content`;
  const dlRes = await fetch(downloadUrl, {
    headers: directUrl ? undefined : { Authorization: `Bearer ${apiKey}` },
  });
  if (!dlRes.ok) {
    throw new Error(`Failed to download Meta Muse Video 2 MP4 (HTTP ${dlRes.status})`);
  }

  const saved = await saveBuffer(
    "creatives/videos",
    `julz-reel-${productId}.mp4`,
    Buffer.from(await dlRes.arrayBuffer())
  );
  return { videoPath: saved, source: "META_MUSE_VIDEO" };
}

export async function generateUgcVideoReel(params: {
  settings: BrandSettingsRow;
  productId: number;
  keyframeImagePath: string;
  productImagePath?: string;
  extraProductImagePaths?: string[];
  videoPrompt: string;
  engine: MediaEngine;
}): Promise<{ videoPath: string; source: GenerationSource }> {
  const { settings, productId, keyframeImagePath, productImagePath, extraProductImagePaths, videoPrompt, engine } = params;
  const creds = resolveCredentials(settings);

  // ENGINE 0 (Primary): Meta Muse Video 2 (muse-video-2.0) via Meta Model API — auto-falls back to Higgsfield AI -> Gemini Veo 3.1
  if (engine === "META_MUSE") {
    if (creds.metaAiApiKey) {
      try {
        return await generateMetaMuseVideo({
          baseUrl: creds.metaAiBaseUrl,
          apiKey: creds.metaAiApiKey,
          model: creds.metaVideoModel,
          productId,
          videoPrompt,
        });
      } catch (err) {
        if (creds.higgsfieldApiKey || creds.geminiApiKey) {
          console.warn(
            "[Media] Meta Muse Video 2 failed, falling back:",
            err instanceof Error ? err.message : err
          );
        } else {
          throw err;
        }
      }
    } else if (creds.higgsfieldApiKey || creds.geminiApiKey) {
      console.warn(
        "[Media] META_AI_API_KEY not set yet — falling back to Higgsfield / Gemini Veo 3.1."
      );
    } else {
      throw new Error(
        "META_AI_API_KEY (Meta Muse Video 2), HIGGSFIELD_API_KEY, or GEMINI_API_KEY fallback is required for video Reel generation."
      );
    }
  }

  // ENGINE 1 (Secondary / Fallback from Meta Muse): Higgsfield AI video (Wan 2.7 / Kling / Seedance / DoP) with automatic Gemini Veo 3.1 fallback
  if (engine === "HIGGSFIELD" || engine === "META_MUSE") {
    if (creds.higgsfieldApiKey) {
      try {
        const imageUrl = await uploadFileToHiggsfield(
          creds.higgsfieldBaseUrl,
          creds.higgsfieldApiKey,
          keyframeImagePath
        );
        const referenceUrls: string[] = [imageUrl];
        const extraPaths = [
          ...(productImagePath ? [productImagePath] : []),
          ...(extraProductImagePaths ?? []),
        ];
        for (const p of extraPaths) {
          if (referenceUrls.length >= 4) break;
          if (!p || p === keyframeImagePath) continue;
          try {
            const url = await uploadFileToHiggsfield(
              creds.higgsfieldBaseUrl,
              creds.higgsfieldApiKey,
              p
            );
            if (url && !referenceUrls.includes(url)) {
              referenceUrls.push(url);
            }
          } catch {
            // skip individual fallback
          }
        }
        const endpoint = `${creds.higgsfieldBaseUrl}/${creds.higgsfieldVideoModel.replace(/^\/+/, "")}`;
        const isMuseOnHiggsfield = creds.higgsfieldVideoModel
          .toLowerCase()
          .includes("muse-video");
        const isMultiProduct = referenceUrls.length > 1;
        const kidsVideoPrompt = isMultiProduct
          ? `Commercial 9:16 multi-outfit children's fashion collection Reel for www.julzkiddies.com. Showcase ALL ${referenceUrls.length} EXACT store outfits from the reference photos (jeans/denim, shirts, two-piece sets & tops) across quick, smooth editorial lookbook cuts with joyful Nigerian children (ages 2-10) wearing each exact store piece. STRICT FIDELITY: Keep every garment's EXACT color shade, EXACT fabric thickness/weight (NOT thicker, NOT lighter), exact print & cut unchanged. Neutral true-to-life studio daylight (no color filters), CHILDREN ONLY (NEVER adult models), zero text overlays, zero watermarks. ${videoPrompt}`
          : `Commercial 9:16 product showcase Reel animating the EXACT children's store item from the reference photo (www.julzkiddies.com). STRICT FIDELITY: Keep the EXACT garment/shoe from the photo unchanged — exact same color shade, exact same fabric weight/thickness (NOT thicker, NOT lighter), exact print, buttons & cut. Smooth luxury studio camera push-in, gentle fabric/detail motion, neutral true-to-life studio lighting (no color filters), children's boutique showcase ONLY (NEVER adult models), zero text overlays, zero watermarks. ${videoPrompt}`;
        const submitRes = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Key ${creds.higgsfieldApiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify(
            isMuseOnHiggsfield
              ? {
                prompt: kidsVideoPrompt,
                image_urls: referenceUrls,
                duration: 8,
                resolution: "720p",
                aspect_ratio: "9:16",
              }
              : {
                prompt: kidsVideoPrompt,
                image_url: imageUrl,
                aspect_ratio: "9:16",
              }
          ),
        });

        const job = (await submitRes.json().catch(() => ({}))) as {
          request_id?: string;
          status_url?: string;
          error?: string;
          detail?: string;
        };
        if (!submitRes.ok || (!job.status_url && !job.request_id)) {
          const errDetail =
            job.error ||
            (typeof job.detail === "string" ? job.detail : job.detail ? JSON.stringify(job.detail) : "Unknown error");
          throw new Error(
            `Higgsfield video submit failed (${submitRes.status}): ${errDetail}`
          );
        }

        const statusUrl =
          job.status_url ||
          `${creds.higgsfieldBaseUrl}/requests/${job.request_id}/status`;
        const { outputUrl } = await pollHiggsfieldJob(
          creds.higgsfieldBaseUrl,
          creds.higgsfieldApiKey,
          statusUrl,
          7 * 60 * 1000
        );

        const vidRes = await fetch(outputUrl);
        if (!vidRes.ok) {
          throw new Error(`Failed to download Higgsfield MP4 (HTTP ${vidRes.status})`);
        }
        const saved = await saveBuffer(
          "creatives/videos",
          `julz-reel-${productId}.mp4`,
          Buffer.from(await vidRes.arrayBuffer())
        );
        return { videoPath: saved, source: "HIGGSFIELD_VIDEO" };
      } catch (err) {
        if (creds.geminiApiKey) {
          console.warn(
            "[Media] Higgsfield video failed, falling back to Gemini Veo 3.1:",
            err instanceof Error ? err.message : err
          );
        } else {
          throw err;
        }
      }
    } else if (creds.geminiApiKey) {
      console.warn(
        "[Media] No Higgsfield key set, falling back to Gemini Veo 3.1."
      );
    } else {
      throw new Error(
        "Higgsfield API Key (or Gemini API Key fallback) is required for video Reel generation."
      );
    }
  }

  // ENGINE 2: Google Veo 3.1
  if (!creds.geminiApiKey) {
    throw new Error("Gemini API Key is required for Veo 3.1 video Reel generation.");
  }
  const ai = new GoogleGenAI({ apiKey: creds.geminiApiKey });
  const keyframe = await readStorageFile(keyframeImagePath);
  if (keyframe.mimeType === "image/svg+xml") {
    throw new Error("Veo 3.1 requires a PNG/JPEG keyframe from Nano Banana 3/Pro.");
  }

  let operation = await ai.models.generateVideos({
    model: creds.geminiVideoModel,
    prompt: videoPrompt,
    image: {
      imageBytes: keyframe.buffer.toString("base64"),
      mimeType: keyframe.mimeType.startsWith("image/")
        ? keyframe.mimeType
        : "image/png",
    },
    config: {
      aspectRatio: "9:16",
      numberOfVideos: 1,
    },
  });

  const maxWaitMs = 6 * 60 * 1000;
  const started = Date.now();
  while (!operation.done) {
    if (Date.now() - started > maxWaitMs) {
      throw new Error("Veo 3.1 video generation timed out after 6 minutes.");
    }
    await new Promise((r) => setTimeout(r, 10_000));
    operation = await ai.operations.getVideosOperation({ operation });
  }

  if (operation.error) {
    throw new Error(`Veo 3.1 error: ${JSON.stringify(operation.error)}`);
  }

  const videoObj = operation.response?.generatedVideos?.[0]?.video;
  if (!videoObj) {
    throw new Error("Veo 3.1 completed without returning a video file.");
  }

  if (videoObj.videoBytes) {
    const saved = await saveBuffer(
      "creatives/videos",
      `julz-reel-${productId}.mp4`,
      Buffer.from(videoObj.videoBytes, "base64")
    );
    return { videoPath: saved, source: "VEO_3_1" };
  }

  if (videoObj.uri) {
    const res = await fetch(videoObj.uri, {
      headers: { "x-goog-api-key": creds.geminiApiKey },
    });
    if (!res.ok) {
      throw new Error(`Failed to download Veo 3.1 video: HTTP ${res.status}`);
    }
    const saved = await saveBuffer(
      "creatives/videos",
      `julz-reel-${productId}.mp4`,
      Buffer.from(await res.arrayBuffer())
    );
    return { videoPath: saved, source: "VEO_3_1" };
  }

  throw new Error("Veo 3.1 returned neither videoBytes nor downloadable URI.");
}

export interface SubmittedVideoJob {
  jobId: string;
  statusUrl: string;
  provider: "HIGGSFIELD_VIDEO" | "META_MUSE_VIDEO";
}

/**
 * Non-blocking video submission: submits the job to Higgsfield (or Meta Muse direct)
 * and returns immediately (~2s) so Vercel never hits the 5-minute function limit.
 */
export async function submitUgcVideoReelJob(params: {
  settings: BrandSettingsRow;
  keyframeImagePath: string;
  productImagePath?: string;
  extraProductImagePaths?: string[];
  videoPrompt: string;
  engine: MediaEngine;
}): Promise<SubmittedVideoJob> {
  const { settings, keyframeImagePath, productImagePath, extraProductImagePaths, videoPrompt, engine } = params;
  const creds = resolveCredentials(settings);

  // Direct Meta Muse Video 2 if META_AI_API_KEY is configured
  if (engine === "META_MUSE" && creds.metaAiApiKey) {
    const createRes = await fetch(`${creds.metaAiBaseUrl}/videos`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.metaAiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: creds.metaVideoModel,
        prompt: videoPrompt,
        duration: 8,
        aspect_ratio: "9:16",
      }),
    });
    const job = (await createRes.json().catch(() => ({}))) as {
      id?: string;
      video_id?: string;
      error?: { message?: string } | string;
    };
    const videoId = job.video_id || job.id;
    if (createRes.ok && videoId) {
      return {
        jobId: videoId,
        statusUrl: `${creds.metaAiBaseUrl}/videos/${encodeURIComponent(videoId)}`,
        provider: "META_MUSE_VIDEO",
      };
    }
    if (!creds.higgsfieldApiKey) {
      const errMsg =
        typeof job.error === "string"
          ? job.error
          : job.error?.message || `HTTP ${createRes.status}`;
      throw new Error(`Meta Muse Video 2 submit failed: ${errMsg}`);
    }
  }

  // Primary async engine: Higgsfield AI (Meta Muse Video 2 / Wan 2.7 / Kling)
  if (!creds.higgsfieldApiKey) {
    throw new Error(
      "HIGGSFIELD_API_KEY is required for async video Reel generation."
    );
  }

  const imageUrl = await uploadFileToHiggsfield(
    creds.higgsfieldBaseUrl,
    creds.higgsfieldApiKey,
    keyframeImagePath
  );
  const referenceUrls: string[] = [imageUrl];
  const extraPaths = [
    ...(productImagePath ? [productImagePath] : []),
    ...(extraProductImagePaths ?? []),
  ];
  for (const p of extraPaths) {
    if (referenceUrls.length >= 4) break;
    if (!p || p === keyframeImagePath) continue;
    try {
      const url = await uploadFileToHiggsfield(
        creds.higgsfieldBaseUrl,
        creds.higgsfieldApiKey,
        p
      );
      if (url && !referenceUrls.includes(url)) {
        referenceUrls.push(url);
      }
    } catch {
      // skip individual fallback
    }
  }
  const endpoint = `${creds.higgsfieldBaseUrl}/${creds.higgsfieldVideoModel.replace(/^\/+/, "")}`;
  const isMuseOnHiggsfield = creds.higgsfieldVideoModel
    .toLowerCase()
    .includes("muse-video");

  const isMultiProduct = referenceUrls.length > 1;
  const kidsVideoPrompt = isMultiProduct
    ? `Commercial 9:16 multi-outfit children's fashion collection Reel for www.julzkiddies.com. Showcase ALL ${referenceUrls.length} EXACT store outfits from the reference photos (jeans/denim, shirts, two-piece sets & tops) across quick, smooth editorial lookbook cuts with joyful Nigerian children (ages 2-10) wearing each exact store piece. STRICT FIDELITY: Keep every garment's EXACT color shade, EXACT fabric thickness/weight (NOT thicker, NOT lighter), exact print & cut unchanged. Neutral true-to-life studio daylight (no color filters), CHILDREN ONLY (NEVER adult models), zero text overlays, zero watermarks. ${videoPrompt}`
    : `Commercial 9:16 product showcase Reel animating the EXACT children's store item from the reference photo (www.julzkiddies.com). STRICT FIDELITY: Keep the EXACT garment/shoe from the photo unchanged — exact same color shade, exact same fabric weight/thickness (NOT thicker, NOT lighter), exact print, buttons & cut. Smooth luxury studio camera push-in, gentle fabric/detail motion, neutral true-to-life studio lighting (no color filters), children's boutique showcase ONLY (NEVER adult models), zero text overlays, zero watermarks. ${videoPrompt}`;

  const submitRes = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Key ${creds.higgsfieldApiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify(
      isMuseOnHiggsfield
        ? {
          prompt: kidsVideoPrompt,
          image_urls: referenceUrls,
          duration: 8,
          resolution: "720p",
          aspect_ratio: "9:16",
        }
        : {
          prompt: kidsVideoPrompt,
          image_url: imageUrl,
          aspect_ratio: "9:16",
        }
    ),
  });

  const job = (await submitRes.json().catch(() => ({}))) as {
    request_id?: string;
    status_url?: string;
    error?: string;
    detail?: string;
  };

  if (!submitRes.ok || (!job.status_url && !job.request_id)) {
    const errDetail =
      job.error ||
      (typeof job.detail === "string"
        ? job.detail
        : job.detail
          ? JSON.stringify(job.detail)
          : "Unknown error");
    throw new Error(
      `Higgsfield video submit failed (${submitRes.status}): ${errDetail}`
    );
  }

  const jobId = job.request_id || crypto.randomUUID();
  const statusUrl =
    job.status_url || `${creds.higgsfieldBaseUrl}/requests/${jobId}/status`;

  return {
    jobId,
    statusUrl,
    provider: "HIGGSFIELD_VIDEO",
  };
}

/**
 * Single-shot non-blocking status check for an in-flight async video job (~500ms).
 * Downloads the completed MP4 into Supabase Storage when ready.
 */
export async function checkUgcVideoReelJob(params: {
  settings: BrandSettingsRow;
  productId: number;
  jobId: string;
  statusUrl: string;
  provider: string;
}): Promise<
  | { state: "PENDING"; rawStatus?: string }
  | { state: "COMPLETED"; videoPath: string; source: GenerationSource }
  | { state: "FAILED"; error: string }
> {
  const { settings, productId, jobId, statusUrl, provider } = params;
  const creds = resolveCredentials(settings);

  if (provider === "META_MUSE_VIDEO" && creds.metaAiApiKey) {
    const stRes = await fetch(statusUrl, {
      headers: { Authorization: `Bearer ${creds.metaAiApiKey}` },
      cache: "no-store",
    });
    const st = (await stRes.json().catch(() => ({}))) as {
      status?: string;
      url?: string;
      output?: { url?: string; video_url?: string };
      error?: { message?: string } | string;
    };
    const status = (st.status || "").toLowerCase();
    if (status === "completed" || status === "succeeded") {
      const directUrl = st.url || st.output?.url || st.output?.video_url;
      const downloadUrl =
        directUrl || `${creds.metaAiBaseUrl}/videos/${encodeURIComponent(jobId)}/content`;
      const dlRes = await fetch(downloadUrl, {
        headers: directUrl ? undefined : { Authorization: `Bearer ${creds.metaAiApiKey}` },
      });
      if (!dlRes.ok) {
        return { state: "FAILED", error: `Failed to download Meta Muse MP4 (HTTP ${dlRes.status})` };
      }
      const saved = await saveBuffer(
        "creatives/videos",
        `julz-reel-${productId}.mp4`,
        Buffer.from(await dlRes.arrayBuffer())
      );
      return { state: "COMPLETED", videoPath: saved, source: "META_MUSE_VIDEO" };
    }
    if (status === "failed" || status === "error" || status === "cancelled") {
      const errMsg = typeof st.error === "string" ? st.error : st.error?.message || status;
      return { state: "FAILED", error: `Meta Muse Video 2 failed: ${errMsg}` };
    }
    return { state: "PENDING", rawStatus: status || "queued" };
  }

  // Higgsfield status check
  if (!creds.higgsfieldApiKey) {
    return { state: "FAILED", error: "Missing HIGGSFIELD_API_KEY to poll job." };
  }

  const res = await fetch(statusUrl, {
    headers: { Authorization: `Key ${creds.higgsfieldApiKey}` },
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as {
    status?: string;
    video?: { url?: string };
    videos?: Array<{ url?: string }>;
    output?: { url?: string; video?: { url?: string } };
    error?: string;
    detail?: string;
  };
  const st = (data.status || "").toLowerCase();

  if (st === "completed" || st === "succeeded") {
    const url =
      data.video?.url ||
      data.videos?.[0]?.url ||
      data.output?.video?.url ||
      data.output?.url;
    if (!url) {
      return { state: "FAILED", error: "Higgsfield completed without returning a video URL." };
    }
    const vidRes = await fetch(url);
    if (!vidRes.ok) {
      return { state: "FAILED", error: `Failed to download Higgsfield MP4 (HTTP ${vidRes.status})` };
    }
    const saved = await saveBuffer(
      "creatives/videos",
      `julz-reel-${productId}.mp4`,
      Buffer.from(await vidRes.arrayBuffer())
    );
    return { state: "COMPLETED", videoPath: saved, source: "HIGGSFIELD_VIDEO" };
  }

  if (
    st === "failed" ||
    st === "canceled" ||
    st === "cancelled" ||
    st === "nsfw" ||
    st === "error"
  ) {
    return {
      state: "FAILED",
      error: `Higgsfield video ${st}: ${data.error || data.detail || "Unknown error"}`,
    };
  }

  return { state: "PENDING", rawStatus: st || "queued" };
}

export async function testHiggsfieldConnection(
  settings?: BrandSettingsRow
): Promise<{ ok: boolean; provider: string; model: string; message: string }> {
  const creds = resolveCredentials(settings);
  if (!creds.higgsfieldApiKey) {
    return {
      ok: false,
      provider: "HIGGSFIELD",
      model: creds.higgsfieldImageModel,
      message: "No Higgsfield API key saved yet.",
    };
  }

  try {
    const res = await fetch(`${creds.higgsfieldBaseUrl}/files/generate-upload-url`, {
      method: "POST",
      headers: {
        Authorization: `Key ${creds.higgsfieldApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content_type: "image/png", filename: "ping.png" }),
    });
    if (res.ok) {
      return {
        ok: true,
        provider: "HIGGSFIELD",
        model: `${creds.higgsfieldImageModel} / ${creds.higgsfieldVideoModel}`,
        message: `Connected to Higgsfield AI (${creds.higgsfieldBaseUrl}). Upload URL endpoint verified.`,
      };
    }
    const text = await res.text();
    return {
      ok: false,
      provider: "HIGGSFIELD",
      model: creds.higgsfieldImageModel,
      message: `Higgsfield returned HTTP ${res.status}: ${text.slice(0, 140)}`,
    };
  } catch (err) {
    return {
      ok: false,
      provider: "HIGGSFIELD",
      model: creds.higgsfieldImageModel,
      message:
        err instanceof Error ? err.message : "Could not reach Higgsfield API.",
    };
  }
}
