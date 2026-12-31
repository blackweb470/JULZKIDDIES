import { GoogleGenAI } from "@google/genai";
import {
  createReferenceSample,
  getRawSettings,
  logProjectMemory,
  resolveCredentials,
} from "./db";
import { callLlmText, extractJsonLoose } from "./llm";
import { saveBuffer } from "./storage";
import type {
  BrandSettingsRow,
  Product,
  ReferenceSample,
  UgcContentType,
} from "./types";

function extractMetaTag(html: string, property: string): string | null {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
    "i"
  );
  const m = re1.exec(html) || re2.exec(html);
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

const DEFAULT_DNA_BY_TYPE: Record<
  UgcContentType,
  { dna: string; lighting: string; framing: string }
> = {
  MIRROR_TRY_ON: {
    dna: "Casual bedroom/apartment mirror fit check. Real phone reflection, relaxed stance, lived-in background details.",
    lighting: "Soft indirect daylight from nearby window, natural skin tones, no studio glare.",
    framing: "Vertical 4:5 or 9:16 mirror reflection showing full upper-body garment fit.",
  },
  STREET_CANDID: {
    dna: "Unposed off-duty street walk shot by a friend on iPhone. Natural movement, urban pavement or cafe backdrop.",
    lighting: "Open shade or warm golden-hour daylight with gentle natural highlights.",
    framing: "Mid-full body slightly off-center, natural walking motion.",
  },
  GRWM_REEL: {
    dna: "Get-ready-with-me intimate POV. Model layering the hero garment while getting ready to step out.",
    lighting: "Clean bright indoor window light mixed with warm ambient room glow.",
    framing: "Chest-up to mid-thigh vertical handheld framing with quick natural movement.",
  },
  UNBOXING: {
    dna: "First-impression package reveal. Hands opening mailer/box and lifting garment toward camera with excitement.",
    lighting: "Even natural daylight over clean table or bed surface.",
    framing: "Slightly angled overhead or chest-level POV showing logo & fabric weight.",
  },
  MACRO_FABRIC: {
    dna: "Tactile close-up showing stitching density, heavy collar rib, seams, and drape quality.",
    lighting: "Soft directional daylight highlighting yarn texture and true garment dye.",
    framing: "Tight 4:5 macro crop with fingers lightly pinching/smoothing fabric.",
  },
  BEFORE_AFTER: {
    dna: "Quick contrast between plain basic outfit and elevated look after putting on the hero piece.",
    lighting: "Consistent natural indoor light so garment transformation stands out cleanly.",
    framing: "Same mirror/wall anchor frame for instant visual comparison.",
  },
  TESTIMONIAL: {
    dna: "Honest direct-to-camera friend recommendation explaining sizing, comfort, and why it gets compliments.",
    lighting: "Flattering window daylight facing the speaker, authentic handheld camera micro-shake.",
    framing: "Medium close-up vertical talking-head showing shoulders and hero garment clearly.",
  },
  OUTFIT_TRANSITION: {
    dna: "Dynamic beat-matched snap/cover transition revealing the fully styled outfit in motion.",
    lighting: "Bright natural indoor-to-outdoor lighting shift for scroll-stopping energy.",
    framing: "Full vertical 9:16 body framing with quick center-axis spin or walk forward.",
  },
};

async function extractAestheticDna(params: {
  settings: BrandSettingsRow;
  title: string;
  ugcType: UgcContentType;
  notes?: string;
  imageAttachment?: { mimeType: string; base64: string };
}): Promise<{ aesthetic_dna: string; lighting_notes: string; framing_notes: string }> {
  const fallback = DEFAULT_DNA_BY_TYPE[params.ugcType] ?? DEFAULT_DNA_BY_TYPE.MIRROR_TRY_ON;

  try {
    const res = await callLlmText({
      settings: params.settings,
      role: "trend_scout",
      requireJson: true,
      imageAttachments: params.imageAttachment ? [params.imageAttachment] : undefined,
      prompt: `Analyze this clothing UGC visual reference sample ("${params.title}", category: ${params.ugcType}).
${params.notes ? `User notes: ${params.notes}` : ""}
Return ONLY JSON:
{
  "aesthetic_dna": "2 crisp sentences describing the exact visual vibe, setting, styling, and realism cues so an image model (Nano Banana 3 / Higgsfield) can recreate it.",
  "lighting_notes": "1 crisp sentence describing lighting direction, warmth, and shadows.",
  "framing_notes": "1 crisp sentence describing camera angle, crop, and smartphone lens feel."
}`,
    });
    const parsed = extractJsonLoose<{
      aesthetic_dna?: string;
      lighting_notes?: string;
      framing_notes?: string;
    }>(res.text);
    if (parsed?.aesthetic_dna) {
      return {
        aesthetic_dna: parsed.aesthetic_dna.trim(),
        lighting_notes: parsed.lighting_notes?.trim() || fallback.lighting,
        framing_notes: parsed.framing_notes?.trim() || fallback.framing,
      };
    }
  } catch {
    // fallback below
  }

  return {
    aesthetic_dna: params.notes ? `${fallback.dna} ${params.notes}` : fallback.dna,
    lighting_notes: fallback.lighting,
    framing_notes: fallback.framing,
  };
}

export async function importPinterestReference(params: {
  url: string;
  ugcType: UgcContentType;
  title?: string;
  notes?: string;
  settings?: BrandSettingsRow;
}): Promise<ReferenceSample> {
  const settings = params.settings ?? getRawSettings();
  let pageTitle = params.title?.trim() || "";
  let pageDesc = params.notes?.trim() || "";
  let imagePath: string | null = null;
  let imageAttachment: { mimeType: string; base64: string } | undefined;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(params.url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36",
      },
    });
    clearTimeout(timer);

    if (res.ok) {
      const html = await res.text();
      const ogTitle = extractMetaTag(html, "og:title");
      const ogDesc = extractMetaTag(html, "og:description");
      const ogImg = extractMetaTag(html, "og:image");

      if (!pageTitle && ogTitle) pageTitle = ogTitle.slice(0, 80);
      if (!pageDesc && ogDesc) pageDesc = ogDesc.slice(0, 240);

      if (ogImg && ogImg.startsWith("http")) {
        const imgRes = await fetch(ogImg);
        if (imgRes.ok) {
          const ct = imgRes.headers.get("content-type") || "image/jpeg";
          if (ct.startsWith("image/")) {
            const buf = Buffer.from(await imgRes.arrayBuffer());
            const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
            imagePath = await saveBuffer("references", `pin-${Date.now()}.${ext}`, buf);
            imageAttachment = { mimeType: ct, base64: buf.toString("base64") };
          }
        }
      }
    }
  } catch {
    // Pinterest may block automated scraping — gracefully still save URL + extracted/default DNA
  }

  const finalTitle = pageTitle || `Pinterest ${params.ugcType.replace(/_/g, " ")} Ref`;
  const dna = await extractAestheticDna({
    settings,
    title: finalTitle,
    ugcType: params.ugcType,
    notes: pageDesc,
    imageAttachment,
  });

  return createReferenceSample({
    title: finalTitle,
    source_type: "PINTEREST_URL",
    source_url: params.url,
    image_path: imagePath,
    ugc_type: params.ugcType,
    aesthetic_dna: dna.aesthetic_dna,
    lighting_notes: dna.lighting_notes,
    framing_notes: dna.framing_notes,
  });
}

async function extractVideoTrainingDna(params: {
  settings: BrandSettingsRow;
  title: string;
  ugcType: UgcContentType;
  notes?: string;
  videoBuffer: Buffer;
  mimeType: string;
}): Promise<{
  aesthetic_dna: string;
  lighting_notes: string;
  framing_notes: string;
  motion_dna: string;
  hook_formula: string;
}> {
  const creds = resolveCredentials(params.settings);
  const fallback = {
    aesthetic_dna: `Authentic Julz Kiddies shop/lifestyle ${params.ugcType.replace(/_/g, " ")} video aesthetic (${params.title}). ${params.notes || "Real natural kidswear movement and parent-friendly visual storytelling."}`,
    lighting_notes: "Warm natural daylight, true-to-life garment fabric colors, zero harsh studio glare.",
    framing_notes: "Vertical 9:16 handheld smartphone framing, eye-level showcase of fit and details.",
    motion_dna: "Smooth handheld walk-in or gentle pan from full outfit down to fabric/shoe detail, natural 1.5–2s pacing cuts.",
    hook_formula: "Open immediately on motion + clear outfit reveal within the first 2 seconds speaking directly to parents.",
  };

  if (creds.geminiApiKey && params.videoBuffer.byteLength <= 18 * 1024 * 1024) {
    try {
      const ai = new GoogleGenAI({ apiKey: creds.geminiApiKey });
      const res = await ai.models.generateContent({
        model: creds.geminiStrategistModel || "gemini-3.1-pro-preview",
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: params.mimeType.startsWith("video/")
                    ? params.mimeType
                    : "video/mp4",
                  data: params.videoBuffer.toString("base64"),
                },
              },
              {
                text: `Watch this personal brand video uploaded by "${params.settings.brand_name}" ("${params.title}", style: ${params.ugcType}).
${params.notes ? `Owner notes: ${params.notes}` : ""}

Extract reusable Video Training DNA so Higgsfield AI & Veo 3.1 can generate new kids' clothing Reels that match this exact filming style.
Return ONLY JSON:
{
  "aesthetic_dna": "2 crisp sentences describing the real background, styling energy, colors, and authenticity",
  "lighting_notes": "exact lighting direction, warmth, and exposure style",
  "framing_notes": "camera angle, distance, vertical 9:16 composition, and lens feel",
  "motion_dna": "exact camera movement, subject movement, cut rhythm, and transition style to replicate in image-to-video prompts",
  "hook_formula": "what happens in the first 3 seconds that grabs parents' attention"
}`,
              },
            ],
          },
        ],
        config: { responseMimeType: "application/json" },
      });

      const parsed = extractJsonLoose<Partial<typeof fallback>>(res.text ?? "");
      if (parsed?.aesthetic_dna || parsed?.motion_dna) {
        return {
          aesthetic_dna: parsed.aesthetic_dna?.trim() || fallback.aesthetic_dna,
          lighting_notes: parsed.lighting_notes?.trim() || fallback.lighting_notes,
          framing_notes: parsed.framing_notes?.trim() || fallback.framing_notes,
          motion_dna: parsed.motion_dna?.trim() || fallback.motion_dna,
          hook_formula: parsed.hook_formula?.trim() || fallback.hook_formula,
        };
      }
    } catch (err) {
      console.warn(
        "[Video Vault] Gemini video analysis failed, using structured fallback:",
        err instanceof Error ? err.message : err
      );
    }
  }

  return fallback;
}

export async function saveUploadedReference(params: {
  fileBuffer: Buffer;
  filename: string;
  mimeType: string;
  title: string;
  ugcType: UgcContentType;
  notes?: string;
  existingObjectPath?: string;
  settings?: BrandSettingsRow;
}): Promise<ReferenceSample> {
  const settings = params.settings ?? getRawSettings();
  const isVideo =
    params.mimeType.startsWith("video/") ||
    /\.(mp4|webm|mov)$/i.test(params.filename);

  const storedPath =
    params.existingObjectPath ||
    (await saveBuffer("references", params.filename, params.fileBuffer));

  if (isVideo) {
    const dna = await extractVideoTrainingDna({
      settings,
      title: params.title,
      ugcType: params.ugcType,
      notes: params.notes,
      videoBuffer: params.fileBuffer,
      mimeType: params.mimeType.startsWith("video/") ? params.mimeType : "video/mp4",
    });

    const sample = createReferenceSample({
      title: params.title,
      source_type: "PERSONAL_VIDEO",
      source_url: null,
      image_path: null,
      video_path: storedPath,
      media_kind: "VIDEO",
      ugc_type: params.ugcType,
      aesthetic_dna: dna.aesthetic_dna,
      lighting_notes: dna.lighting_notes,
      framing_notes: dna.framing_notes,
      motion_dna: dna.motion_dna,
      hook_formula: dna.hook_formula,
    });

    logProjectMemory({
      category: "BRAND_FACT",
      title: `Trained AI Video Vault: "${sample.title}"`,
      detail: `Motion DNA: ${dna.motion_dna} | 3s Hook: ${dna.hook_formula}`,
      metadata: { sample_id: sample.id, media_kind: "VIDEO" },
    });

    return sample;
  }

  const dna = await extractAestheticDna({
    settings,
    title: params.title,
    ugcType: params.ugcType,
    notes: params.notes,
    imageAttachment: {
      mimeType: params.mimeType.startsWith("image/") ? params.mimeType : "image/png",
      base64: params.fileBuffer.toString("base64"),
    },
  });

  const sample = createReferenceSample({
    title: params.title,
    source_type: "PERSONAL_PHOTO",
    source_url: null,
    image_path: storedPath,
    video_path: null,
    media_kind: "IMAGE",
    ugc_type: params.ugcType,
    aesthetic_dna: dna.aesthetic_dna,
    lighting_notes: dna.lighting_notes,
    framing_notes: dna.framing_notes,
  });

  logProjectMemory({
    category: "BRAND_FACT",
    title: `Trained AI Photo Vault: "${sample.title}"`,
    detail: dna.aesthetic_dna,
    metadata: { sample_id: sample.id, media_kind: "IMAGE" },
  });

  return sample;
}

export async function scoutPinterestAesthetics(params: {
  settings: BrandSettingsRow;
  products: Product[];
  missionPrompt?: string;
}): Promise<{ samples: ReferenceSample[]; provider: string; model: string }> {
  const { settings, products, missionPrompt } = params;
  const creds = resolveCredentials(settings);
  const prodSummary = products.map((p) => `${p.name} (${p.category})`).join(", ") || "children's clothing and baby wear";

  if (creds.geminiApiKey) {
    try {
      const res = await callLlmText({
        settings,
        role: "trend_scout",
        useGoogleSearch: true,
        prompt: `Search Pinterest aesthetic trends (site:pinterest.com and Instagram children's fashion boutique lookboards) for professional CHILDREN'S CLOTHING photography and 9:16 kids' Reels matching: ${prodSummary}. CHILDREN'S FASHION ONLY — never adult streetwear.
${missionPrompt ? `Mission focus: ${missionPrompt}` : ""}

Return ONLY valid JSON with 2 visual reference samples:
{
  "samples": [
    {
      "title": "short Pinterest-style board name",
      "ugc_type": "MIRROR_TRY_ON" | "STREET_CANDID" | "GRWM_REEL" | "UNBOXING" | "MACRO_FABRIC" | "BEFORE_AFTER" | "TESTIMONIAL" | "OUTFIT_TRANSITION",
      "source_url": "real pinterest search or pin URL if found",
      "aesthetic_dna": "2 crisp sentences detailing exact pose, background, styling props, and realism",
      "lighting_notes": "lighting direction & color temperature",
      "framing_notes": "camera angle, crop & smartphone lens feel"
    }
  ]
}`,
      });

      const parsed = extractJsonLoose<{
        samples?: Array<{
          title?: string;
          ugc_type?: UgcContentType;
          source_url?: string;
          aesthetic_dna?: string;
          lighting_notes?: string;
          framing_notes?: string;
        }>;
      }>(res.text);

      if (parsed?.samples && parsed.samples.length > 0) {
        const created: ReferenceSample[] = [];
        for (const s of parsed.samples.slice(0, 2)) {
          const validType: UgcContentType =
            s.ugc_type && s.ugc_type in DEFAULT_DNA_BY_TYPE
              ? s.ugc_type
              : "STREET_CANDID";
          created.push(
            createReferenceSample({
              title: s.title?.trim() || "Pinterest Aesthetic Sample",
              source_type: "AGENT_DISCOVERED",
              source_url:
                s.source_url?.trim() ||
                res.citations[0]?.uri ||
                `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(prodSummary + " ugc outfit")}`,
              image_path: null,
              ugc_type: validType,
              aesthetic_dna: s.aesthetic_dna?.trim() || DEFAULT_DNA_BY_TYPE[validType].dna,
              lighting_notes: s.lighting_notes?.trim() || DEFAULT_DNA_BY_TYPE[validType].lighting,
              framing_notes: s.framing_notes?.trim() || DEFAULT_DNA_BY_TYPE[validType].framing,
            })
          );
        }
        return { samples: created, provider: res.provider, model: res.model };
      }
    } catch {
      // Fallback below
    }
  }

  // Clean structured fallback sample in Simulation Mode
  const item = products[0]?.name || "signature drop";
  const created = createReferenceSample({
    title: `Pinterest Scout: ${item} Kids Boutique Lookbook`,
    source_type: "AGENT_DISCOVERED",
    source_url: `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(item + " kids fashion outfit lookbook")}`,
    image_path: null,
    ugc_type: "GRWM_REEL",
    aesthetic_dna: `Bright, joyful children's boutique commercial Reel featuring a child wearing the ${item}. Clean editorial daylight, crisp fabric close-up, and neat styling parents love.`,
    lighting_notes: "Crisp side window daylight shifting to warm outdoor sun at doorway cut.",
    framing_notes: "9:16 vertical phone propped on dresser, medium-full body shot entering frame mid-motion.",
  });
  return { samples: [created], provider: "SIMULATED", model: "local-rules" };
}
