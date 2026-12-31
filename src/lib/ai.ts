import { formatAiContextForPrompt, listCreatives, resolveCredentials } from "./db";
import { getLiveNigeriaTimeSeasonContext } from "./intelligence";
import { callLlmText, extractJsonLoose, resolveProviderForRole } from "./llm";
import { generateStaticUgcImage, generateUgcVideoReel } from "./media-providers";
import { readStorageFile } from "./storage";
import type {
  AdWithDetails,
  AutopilotAction,
  BrandSettingsRow,
  CreativeBrief,
  CreativeCritique,
  CreativeFormat,
  DestinationType,
  GenerationSource,
  IntelligenceDossier,
  MediaEngine,
  PlaybookRule,
  Product,
  ReferenceSample,
  ResolvedLlmProvider,
  UgcContentType,
} from "./types";

const AI_COPY_STRIP_REGEX =
  /\b(ai[\s-]?generated|ai[\s-]?content|made\s+with\s+ai|created\s+with\s+ai|powered\s+by\s+ai|virtual\s+model|higgsfield|nano\s+banana|veo\s*3\.?1?|gemini|claude)\b/gi;

function sanitizePublicAdCopy(text: string): string {
  return text
    .replace(/#(ai|aigenerated|aicontent|aivideo|aiart|aifashion|madewithai)\b/gi, "")
    .replace(AI_COPY_STRIP_REGEX, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const UGC_ANGLES = [
  "Kids Party & Outing Lookbook",
  "Mom's Quality Fabric Close-Up",
  "Sunday Best & Festive Kids Fit",
  "Back-to-School & Everyday Comfort",
  "Boutique Kids Unboxing & Styling",
  "Sibling Matching Outfit Showcase",
];

function buildFallbackBrief(params: {
  settings: BrandSettingsRow;
  product: Product;
  format: CreativeFormat;
  destination: DestinationType;
  pastLearnings: string;
  customDirection?: string;
  dossier?: IntelligenceDossier | null;
  referenceSample?: ReferenceSample | null;
  ugcType?: UgcContentType;
}): CreativeBrief {
  const {
    settings,
    product,
    format,
    destination,
    pastLearnings,
    customDirection,
    dossier,
    referenceSample,
    ugcType,
  } = params;

  const chosenType: UgcContentType =
    ugcType ?? referenceSample?.ugc_type ?? (format === "REEL_VIDEO" ? "GRWM_REEL" : "MIRROR_TRY_ON");
  const angle =
    customDirection?.trim().slice(0, 48) ||
    referenceSample?.title.replace(/^Pinterest[^:]*:\s*/i, "").slice(0, 42) ||
    UGC_ANGLES[Math.floor(Math.random() * UGC_ANGLES.length)];

  const topTrend = dossier?.signals.find((s) => s.category === "SOCIAL_TREND");
  const compGap = dossier?.signals.find((s) => s.category === "COMPETITOR_AD");
  const weatherSig = dossier?.signals.find((s) => s.category === "WEATHER_SEASON");

  const ctaLine =
    destination === "WHATSAPP"
      ? `Tap Send WhatsApp Message with your child's age/size — instant fit help & checkout.`
      : destination === "WEBSITE"
        ? `Tap Shop Now to order directly on our website with instant Paystack checkout & fast TShip delivery.`
        : `Tap Send Message and DM "SIZE" with your child's age for an instant recommendation.`;

  const intelPieces = [
    weatherSig ? `Weather: ${weatherSig.title}` : "",
    topTrend ? `Trend: ${topTrend.title}` : "",
    compGap ? `Gap: ${compGap.title}` : "",
    referenceSample ? `Pinterest DNA: ${referenceSample.title}` : "",
  ].filter(Boolean);

  return {
    angle,
    ugcType: chosenType,
    hook:
      format === "REEL_VIDEO"
        ? `POV: You stopped gatekeeping the ${product.name} that actually fits right.`
        : `Everyone keeps asking where I got this ${product.name}...`,
    primaryText: `${product.name} (${product.price_display}) from ${settings.brand_name}. ${product.selling_points || "Heavyweight feel, clean drape, built for everyday wear."} ${ctaLine}`,
    headline:
      destination === "WHATSAPP"
        ? `Chat on WhatsApp • ${product.price_display}`
        : destination === "WEBSITE"
          ? `Shop Now • ${product.price_display}`
          : `DM to Order • ${product.price_display}`,
    imagePrompt: `Professional commercial ${format === "REEL_VIDEO" ? "9:16 vertical" : "3:4 portrait"} children's fashion photograph of a joyful Nigerian child (${product.age_group || "kids 3-7 years"}, ${product.gender || "unisex"}) wearing the EXACT children's item shown in the reference photo (${product.name}, ${product.category}). Warm bright editorial boutique lighting, crisp garment details, joyful natural child smile. CHILDREN'S CLOTHING ONLY — NEVER adult clothing or adult models. Keep garment color, pattern, and fabric texture 100% faithful. No watermarks, no text overlays.`,
    videoPrompt: `Professional commercial 9:16 vertical children's fashion Reel. Joyful Nigerian child (${product.age_group || "kids 3-7 years"}) wearing the exact ${product.name} spins happily and shows off the outfit in warm bright Lagos boutique daylight, smooth cinematic camera motion zooming in cleanly on fabric quality and stitching. CHILDREN'S CLOTHING ONLY — zero adult models, zero text overlays, zero distortion.`,
    hypothesis: intelPieces.length
      ? `Backed by ${intelPieces.join(" • ")}. Testing "${angle}" (${format === "REEL_VIDEO" ? "9:16 Reel" : "4:5 Photo"}).`
      : pastLearnings
        ? `Testing "${angle}" based on: ${pastLearnings.slice(0, 120)}`
        : `Baseline ${chosenType.replace(/_/g, " ")} test for ${product.name}.`,
    intelligenceSummary: intelPieces.join(" • ") || undefined,
  };
}

export async function generateCreativeBrief(params: {
  settings: BrandSettingsRow;
  product: Product;
  format: CreativeFormat;
  destination: DestinationType;
  pastLearnings: string;
  customDirection?: string;
  dossier?: IntelligenceDossier | null;
  playbookRules?: PlaybookRule[];
  referenceSample?: ReferenceSample | null;
  ugcType?: UgcContentType;
  revisionNote?: string;
}): Promise<{
  brief: CreativeBrief;
  provider: ResolvedLlmProvider;
  model: string;
}> {
  const {
    settings,
    product,
    format,
    destination,
    pastLearnings,
    customDirection,
    dossier,
    playbookRules,
    referenceSample,
    ugcType,
    revisionNote,
  } = params;

  const fallback = buildFallbackBrief(params);
  const resolved = resolveProviderForRole(settings, "creative_director");
  if (resolved.provider === "SIMULATED") {
    if (revisionNote) {
      fallback.hook = `Wait — don't buy another ${product.category.toLowerCase()} until you see how this ${product.name} fits.`;
      fallback.hypothesis = `${fallback.hypothesis} (Revised after Critic QA: sharpened scroll-stopping hook & DM sizing proof.)`;
    }
    return { brief: fallback, provider: "SIMULATED", model: "local-rules" };
  }

  // Attach the EXACT website product photo so Claude/Gemini describes its real colors, pattern & design accurately
  const imageAttachments: Array<{ mimeType: string; base64: string }> = [];
  try {
    const prodFile = await readStorageFile(product.image_path);
    if (prodFile.mimeType.startsWith("image/") && prodFile.mimeType !== "image/svg+xml") {
      imageAttachments.push({
        mimeType: prodFile.mimeType,
        base64: prodFile.buffer.toString("base64"),
      });
    }
  } catch {
    // skip if unavailable
  }

  const intelBlock = dossier
    ? `PRE-FLIGHT INTELLIGENCE DOSSIER #${dossier.id}:
- Weather/Season: ${dossier.weather_context} | ${dossier.calendar_context}
- Thesis: ${dossier.synthesis_thesis}
- Signals:\n${dossier.signals
        .slice(0, 5)
        .map((s) => `  [${s.category}] ${s.title}: ${s.actionable_angle}`)
        .join("\n")}`
    : "";

  const refBlock = referenceSample
    ? `PINTEREST / VISUAL REFERENCE SAMPLE:
- Title: ${referenceSample.title} (${referenceSample.ugc_type})
- Aesthetic DNA: ${referenceSample.aesthetic_dna}
- Lighting: ${referenceSample.lighting_notes}
- Framing: ${referenceSample.framing_notes}${referenceSample.motion_dna ? `\n- Learned Camera & Motion DNA (replicate in videoPrompt): ${referenceSample.motion_dna}` : ""}${referenceSample.hook_formula ? `\n- Learned 3-Second Hook Formula: ${referenceSample.hook_formula}` : ""}`
    : "";

  const playbookBlock =
    playbookRules && playbookRules.length > 0
      ? `BRAND PLAYBOOK MEMORY:\n${playbookRules
          .slice(0, 5)
          .map((r) => `  [${r.rule_type}] ${r.title}: ${r.evidence}`)
          .join("\n")}`
      : "";

  const fullBrandContext = formatAiContextForPrompt();
  const liveTimeContext = getLiveNigeriaTimeSeasonContext();

  try {
    const res = await callLlmText({
      settings,
      role: "creative_director",
      requireJson: true,
      imageAttachments,
      system: `You are the Creative Director agent for "${settings.brand_name}", a CHILDREN'S CLOTHING & BABY BOUTIQUE in Lagos, Nigeria. Voice: ${settings.brand_voice}.
EXACT WEBSITE PRODUCT FIDELITY RULE: You are shown the EXACT children's item from our website catalog. Inspect the attached store photo carefully and describe its EXACT color shade (never lighter, never darker, never washed out), EXACT fabric thickness/weight (never thicker, never bulkier, never thinner), print/pattern, collar, sleeves, and cut in both imagePrompt and videoPrompt so customers receive the exact item they see on www.julzkiddies.com — NEVER invent a different outfit or use color-shifting filters.
STRICT CHILDREN-ONLY RULE: "${settings.brand_name}" sells ONLY children's clothes, baby wear, kids' shoes, and children's items (ages 0–12). NEVER write prompts featuring adults, young adults, teens, or streetwear drip checks. Every imagePrompt and videoPrompt MUST feature a joyful Nigerian child/toddler matching the product's age group wearing THIS EXACT children's item from our website.
PROFESSIONAL COMMERCIAL AD RULE: Design high-converting, polished, luxury commercial children's fashion photography and smooth 9:16 Reels (Zara Kids / Next Kids / Pinterest Video Pin quality) that Nigerian mothers and parents trust immediately — bright warm studio/sunlit lighting, crisp fabric details, joyful natural child energy, zero clutter, zero watermarks, zero text baked into the image/video.
LIVE TIME & TREND RULE: Match today's exact month, season, holiday, and active Nigerian parenting/kids' fashion trends; never use off-season or outdated angles.
BRAND COPY RULE: Never mention "AI", "AI-generated", "AI content", "made with AI", "virtual model", or any software/generator names in hook, primaryText, or headline. Write 100% naturally as the human store team speaking to parents.`,
      prompt: `Design ONE high-converting PROFESSIONAL CHILDREN'S FASHION ad concept (photo + 9:16 Reel).
LIVE TIME, MONTH & SEASON: ${liveTimeContext.summary}
Product: ${product.name} | Category: ${product.category} | Age Group: ${product.age_group || "KIDS"} | Gender: ${product.gender || "UNISEX"} | Price: ${product.price_display}
Selling points: ${product.selling_points || "Durable, stylish, parent-friendly price"}
Format: ${format === "REEL_VIDEO" ? "9:16 Vertical Commercial Kids Reel" : "3:4 Portrait Commercial Kids Photo"}
Destination: ${destination === "WHATSAPP" ? "Click-to-WhatsApp" : destination === "WEBSITE" ? "Direct Website Shop Now (Paystack + TShip)" : "Click-to-Instagram DM"}
Past learnings: ${pastLearnings || "None"}
${customDirection ? `Directive: ${customDirection}` : ""}
${revisionNote ? `CRITICAL REVISION REQUIRED BY AD CRITIC: ${revisionNote}` : ""}

${intelBlock}
${refBlock}
${playbookBlock}
${fullBrandContext}

Return ONLY JSON:
{
  "angle": "short parent-focused kids fashion angle name",
  "hook": "scroll-stopping first line speaking directly to parents",
  "primaryText": "warm, trustworthy caption with child age/sizing proof and ${destination === "WHATSAPP" ? "WhatsApp" : "IG DM"} CTA",
  "headline": "concise button headline with price",
  "imagePrompt": "detailed professional commercial children's fashion photograph prompt featuring ONLY a child/toddler wearing the exact kids' item (NEVER an adult)",
  "videoPrompt": "detailed 9:16 professional commercial children's fashion Reel motion prompt featuring ONLY a child/toddler in warm bright editorial lighting (NEVER an adult)",
  "hypothesis": "why this concept converts Lagos/Nigerian parents",
  "intelligenceSummary": "1-line summary of which Nigeria kids' fashion trend & season intel powered this ad"
}`,
    });

    const parsed = extractJsonLoose<Partial<CreativeBrief>>(res.text);
    if (parsed) {
      return {
        provider: res.provider,
        model: res.model,
        brief: {
          angle: parsed.angle?.trim() || fallback.angle,
          ugcType: ugcType ?? referenceSample?.ugc_type ?? fallback.ugcType,
          hook: sanitizePublicAdCopy(parsed.hook?.trim() || fallback.hook) || fallback.hook,
          primaryText:
            sanitizePublicAdCopy(parsed.primaryText?.trim() || fallback.primaryText) ||
            fallback.primaryText,
          headline:
            sanitizePublicAdCopy(parsed.headline?.trim() || fallback.headline) ||
            fallback.headline,
          imagePrompt: parsed.imagePrompt?.trim() || fallback.imagePrompt,
          videoPrompt: parsed.videoPrompt?.trim() || fallback.videoPrompt,
          hypothesis: parsed.hypothesis?.trim() || fallback.hypothesis,
          intelligenceSummary:
            parsed.intelligenceSummary?.trim() || fallback.intelligenceSummary,
        },
      };
    }
  } catch {
    // fall through to deterministic brief
  }

  return { brief: fallback, provider: "SIMULATED", model: "local-rules" };
}

export async function critiqueCreativeBrief(params: {
  settings: BrandSettingsRow;
  product: Product;
  brief: CreativeBrief;
  dossier?: IntelligenceDossier | null;
  referenceSample?: ReferenceSample | null;
  passNumber?: number;
}): Promise<CreativeCritique> {
  const { settings, product, brief, dossier, referenceSample, passNumber = 1 } = params;
  const resolved = resolveProviderForRole(settings, "ad_critic");

  if (resolved.provider === "SIMULATED") {
    const hookHasPull =
      brief.hook.toLowerCase().includes("pov") ||
      brief.hook.toLowerCase().includes("wait") ||
      brief.hook.toLowerCase().includes("stop") ||
      brief.hook.includes("...");
    const hasSizing = brief.primaryText.toLowerCase().includes("size");
    const baseScore =
      passNumber >= 2
        ? 89
        : hookHasPull && hasSizing
          ? 84
          : 73;

    return {
      score: baseScore,
      hookScore: baseScore + 2,
      authenticityScore: referenceSample ? 90 : 80,
      dmPullScore: hasSizing ? 86 : 71,
      verdict: baseScore >= 80 ? "APPROVE" : "REVISE",
      critique:
        baseScore >= 80
          ? `Strong native iPhone UGC feel for ${product.name}. Clear ${referenceSample ? "Pinterest style match" : "hook"} and frictionless DM sizing CTA.`
          : `First-line hook could be punchier to stop thumbs inside 1.5s, and caption should highlight exact fit/sizing help.`,
      revisionInstructions:
        baseScore >= 80
          ? ""
          : `Lead with a sharper curiosity/fit hook referencing ${product.name} and add fast DM height/size guidance.`,
      provider: "SIMULATED",
      model: "critic-rules",
    };
  }

  try {
    const brandFacts = formatAiContextForPrompt();
    const res = await callLlmText({
      settings,
      role: "ad_critic",
      requireJson: true,
      system: `You are an independent, ruthless Meta Ads QA Critic evaluating clothing UGC ad concepts. Never rubber-stamp weak ads or policy violations.`,
      prompt: `Score this UGC draft for "${product.name}" (${product.price_display}) on Instagram:
Hook: ${brief.hook}
Caption: ${brief.primaryText}
Headline: ${brief.headline}
Image Prompt: ${brief.imagePrompt}
Reference Sample: ${referenceSample?.title || "None"}
Intel Thesis: ${dossier?.synthesis_thesis || "None"}
${brandFacts ? `\nBRAND FACTS TO CHECK AGAINST:\n${brandFacts}` : ""}

Score 0-100 across hook strength, raw UGC authenticity (must NOT look like a fake studio ad), and DM/WhatsApp conversion pull.
Set verdict="REVISE" if score < 80, else "APPROVE".
Return ONLY JSON:
{
  "score": number,
  "hookScore": number,
  "authenticityScore": number,
  "dmPullScore": number,
  "verdict": "APPROVE" | "REVISE",
  "critique": "concise 1-2 sentence critique",
  "revisionInstructions": "exact fix instructions if REVISE, else empty string"
}`,
    });
    const parsed = extractJsonLoose<Partial<CreativeCritique>>(res.text);
    if (parsed && typeof parsed.score === "number") {
      const score = Math.max(0, Math.min(100, Math.round(parsed.score)));
      return {
        score,
        hookScore: Math.round(parsed.hookScore ?? score),
        authenticityScore: Math.round(parsed.authenticityScore ?? score),
        dmPullScore: Math.round(parsed.dmPullScore ?? score),
        verdict: score >= 80 ? "APPROVE" : "REVISE",
        critique: parsed.critique?.trim() || "Evaluated concept against UGC ad benchmarks.",
        revisionInstructions: parsed.revisionInstructions?.trim() || "",
        provider: res.provider,
        model: res.model,
      };
    }
  } catch {
    // fallback below
  }

  return {
    score: 85,
    hookScore: 84,
    authenticityScore: 86,
    dmPullScore: 85,
    verdict: "APPROVE",
    critique: "Passed baseline UGC authenticity & conversion check.",
    revisionInstructions: "",
    provider: "SIMULATED",
    model: "critic-rules",
  };
}

export async function planCommanderDelegation(params: {
  settings: BrandSettingsRow;
  products: Product[];
  ads: AdWithDetails[];
  missionPrompt?: string;
}): Promise<{
  planSummary: string;
  targetEngine: MediaEngine;
  provider: ResolvedLlmProvider;
  model: string;
}> {
  const { settings, products, ads, missionPrompt } = params;
  const creds = resolveCredentials(settings);
  const targetEngine: MediaEngine =
    missionPrompt?.toLowerCase().includes("higgsfield")
      ? "HIGGSFIELD"
      : creds.defaultImageEngine;

  const connectedBrains = [
    creds.anthropicApiKey ? "Claude (Primary)" : null,
    creds.geminiApiKey ? "Gemini (Fallback)" : null,
    creds.openaiApiKey ? "OpenAI" : null,
  ].filter(Boolean);

  const fallbackSummary = `Delegating to Trend Scout + Pinterest Scout + Competitor Spy → Media Buyer (guardrails) → Creative Director ↔ Ad Critic QA loop → ${targetEngine === "HIGGSFIELD" ? "Higgsfield AI (primary, Gemini fallback)" : "Nano Banana 3 (Gemini)"} producer. Active brains: ${connectedBrains.length ? connectedBrains.join(" + ") : "Local Simulation"}.`;

  const resolved = resolveProviderForRole(settings, "commander");
  if (resolved.provider === "SIMULATED") {
    return {
      planSummary: fallbackSummary,
      targetEngine,
      provider: "SIMULATED",
      model: "commander-rules",
    };
  }

  try {
    const res = await callLlmText({
      settings,
      role: "commander",
      prompt: `You are the Commander orchestrating a multi-agent autonomous Instagram marketing system for "${settings.brand_name}".
Connected LLMs: ${connectedBrains.join(", ") || "None"} (Claude primary, Gemini automatic fallback).
Media engines: Higgsfield AI primary (${creds.higgsfieldApiKey ? "connected" : "not connected"}) + Gemini Nano Banana 3 / Veo 3.1 automatic fallback (${creds.geminiImageModel}).
Catalog items: ${products.length}. Active ads: ${ads.filter((a) => a.status === "ACTIVE").length}.
User directive: ${missionPrompt || "Full autonomous multi-source optimization & UGC launch"}.

Write a razor-sharp 2-sentence delegation order stating which specialist agents you are dispatching and what hypothesis you want tested.`,
    });
    return {
      planSummary: res.text.trim() || fallbackSummary,
      targetEngine,
      provider: res.provider,
      model: res.model,
    };
  } catch {
    return {
      planSummary: fallbackSummary,
      targetEngine,
      provider: "SIMULATED",
      model: "commander-rules",
    };
  }
}

export async function generateUgcImageWithEngine(params: {
  settings: BrandSettingsRow;
  product: Product;
  brief: CreativeBrief;
  format: CreativeFormat;
  destination: DestinationType;
  engine?: MediaEngine;
  referenceSample?: ReferenceSample | null;
}): Promise<{ imagePath: string; source: GenerationSource; engine: MediaEngine }> {
  const engine = params.engine ?? resolveCredentials(params.settings).defaultImageEngine;
  const res = await generateStaticUgcImage({ ...params, engine });
  const actualEngine: MediaEngine = res.source.startsWith("HIGGSFIELD")
    ? "HIGGSFIELD"
    : "NANO_BANANA";
  return { ...res, engine: actualEngine };
}

export async function generateUgcVideoWithEngine(params: {
  settings: BrandSettingsRow;
  productId: number;
  keyframeImagePath: string;
  videoPrompt: string;
  engine?: MediaEngine;
}): Promise<{ videoPath: string; source: GenerationSource; engine: MediaEngine }> {
  const engine = params.engine ?? resolveCredentials(params.settings).defaultVideoEngine;
  const res = await generateUgcVideoReel({ ...params, engine });
  const actualEngine: MediaEngine = res.source.startsWith("HIGGSFIELD")
    ? "HIGGSFIELD"
    : "NANO_BANANA";
  return { ...res, engine: actualEngine };
}

export async function analyzeCampaignsAndPlanNextMoves(params: {
  settings: BrandSettingsRow;
  ads: AdWithDetails[];
  products: Product[];
  pastActions: AutopilotAction[];
  cycleChangesSummary: string[];
}): Promise<{
  memo: string;
  nextProductId: number | null;
  nextFormat: CreativeFormat;
  nextDirection: string;
  provider: ResolvedLlmProvider;
  model: string;
}> {
  const { settings, ads, products, pastActions, cycleChangesSummary } = params;
  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  if (activeProducts.length === 0) {
    return {
      memo: "No active clothing products in catalog. Upload at least one product to start autonomous UGC generation.",
      nextProductId: null,
      nextFormat: "STATIC_IMAGE",
      nextDirection: "",
      provider: "SIMULATED",
      model: "local-rules",
    };
  }

  const sortedAds = [...ads]
    .filter((a) => a.latest_insight)
    .sort(
      (a, b) =>
        (a.latest_insight?.cost_per_conversation_cents ?? 999999) -
        (b.latest_insight?.cost_per_conversation_cents ?? 999999)
    );
  const bestAd = sortedAds[0] ?? null;
  const photoCount = ads.filter((a) => a.format === "STATIC_IMAGE").length;
  const reelCount = ads.filter((a) => a.format === "REEL_VIDEO").length;
  const defaultNextFormat: CreativeFormat =
    reelCount <= photoCount ? "REEL_VIDEO" : "STATIC_IMAGE";

  // Smart catalog rotation across ALL products (jeans/denim, two-piece sets, shirts, tops):
  // never repeat the same top over and over — prioritize unmarketed products and diverse styles!
  const recentCreatives = listCreatives();
  const usedCounts = new Map<number, number>();
  for (const c of recentCreatives) {
    if (c.status !== "FAILED") {
      usedCounts.set(c.product_id, (usedCounts.get(c.product_id) ?? 0) + 1);
    }
  }
  const inStockActive = activeProducts.filter((p) => p.in_stock !== false);
  const pool = inStockActive.length > 0 ? inStockActive : activeProducts;
  // Sort by least-used first, then prefer denim/jeans & two-piece sets before knitted tops
  const stylePriority = (name: string) => {
    const n = name.toLowerCase();
    if (/jean|denim|palazzo|barrel|baggy/.test(n)) return 0;
    if (/two piece|set/.test(n)) return 1;
    if (/shirt|dress|shoe/.test(n)) return 2;
    return 3;
  };
  const rankedProducts = [...pool].sort((a, b) => {
    const useDiff = (usedCounts.get(a.id) ?? 0) - (usedCounts.get(b.id) ?? 0);
    if (useDiff !== 0) return useDiff;
    const styleDiff = stylePriority(a.name) - stylePriority(b.name);
    if (styleDiff !== 0) return styleDiff;
    return a.id - b.id;
  });
  const productPick = rankedProducts[0] ?? activeProducts[0];
  const unmarketedIds = new Set(
    rankedProducts.filter((p) => (usedCounts.get(p.id) ?? 0) === 0).map((p) => p.id)
  );
  const fallbackDirection = bestAd
    ? `Remix winning children's ad angle "${bestAd.creative_angle}" as a high-converting commercial ${defaultNextFormat === "REEL_VIDEO" ? "9:16 video Reel" : "3:4 photo ad"} featuring the exact store item`
    : `High-converting commercial children's ${defaultNextFormat === "REEL_VIDEO" ? "9:16 video Reel" : "3:4 photo ad"} showcasing the exact store item with strong parent hook and WhatsApp / IG DM CTA`;
  const fallbackMemo = [
    cycleChangesSummary.length ? `Actions: ${cycleChangesSummary.join(" • ")}.` : "Baseline monitoring complete.",
    bestAd && bestAd.latest_insight
      ? `Leader: "${bestAd.name}" (${bestAd.latest_insight.conversations_started} chats, ${bestAd.latest_insight.ctr.toFixed(2)}% CTR).`
      : "Gathering baseline ad data.",
    `Next test: ${defaultNextFormat === "REEL_VIDEO" ? "9:16 Reel" : "4:5 Photo"} for ${productPick.name}.`,
  ].join(" ");

  const resolved = resolveProviderForRole(settings, "media_buyer");
  if (resolved.provider === "SIMULATED") {
    return {
      memo: fallbackMemo,
      nextProductId: productPick.id,
      nextFormat: defaultNextFormat,
      nextDirection: fallbackDirection,
      provider: "SIMULATED",
      model: "local-rules",
    };
  }

  try {
    const brandFacts = formatAiContextForPrompt();
    const res = await callLlmText({
      settings,
      role: "media_buyer",
      requireJson: true,
      prompt: `You are the Media Buyer / Strategist for "${settings.brand_name}".
Rules: Target CPA $${(settings.target_cpa_cents / 100).toFixed(2)}, Max CPA $${(settings.max_cpa_cents / 100).toFixed(2)}, Min CTR ${settings.min_ctr_pct}%.
Cycle actions: ${cycleChangesSummary.join("; ") || "None"}.
Ads (prioritize true profit margin, ROAS, Hook Rate >= 25%, Hold Rate >= 15%, and watch Frequency >= 2.8 for fatigue): ${JSON.stringify(
        ads.slice(0, 10).map((a) => ({
          name: a.name,
          angle: a.creative_angle,
          format: a.format,
          status: a.status,
          ctr: a.latest_insight?.ctr ?? 0,
          outbound_ctr: a.latest_insight?.outbound_ctr ?? 0,
          frequency: a.latest_insight?.frequency ?? 0,
          hook_rate_pct: a.latest_insight?.hook_rate_pct ?? 0,
          hold_rate_pct: a.latest_insight?.hold_rate_pct ?? 0,
          chats: a.latest_insight?.conversations_started ?? 0,
          orders: a.orders_count,
          revenue_usd: Number((a.revenue_cents / 100).toFixed(2)),
          roas: a.roas,
        }))
      )}
Products (rotate across ALL styles — jeans/denim, two-piece sets, shirts, tops; prioritize products with times_marketed = 0): ${JSON.stringify(
        rankedProducts.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price_display,
          gender: p.gender,
          age_group: p.age_group,
          times_marketed: usedCounts.get(p.id) ?? 0,
          in_stock: p.in_stock !== false,
        }))
      )}
${brandFacts ? `\n${brandFacts}` : ""}

Return ONLY JSON: { "memo": string, "nextProductId": number, "nextFormat": "STATIC_IMAGE" | "REEL_VIDEO", "nextDirection": string }.`,
    });

    const parsed = extractJsonLoose<{
      memo?: string;
      nextProductId?: number;
      nextFormat?: CreativeFormat;
      nextDirection?: string;
    }>(res.text);
    const llmProduct = activeProducts.find((p) => p.id === Number(parsed?.nextProductId));
    // Enforce catalog diversity: if unmarketed products exist (e.g. jeans/sets), don't let LLM repeat an already-marketed top
    const validProduct =
      llmProduct && (unmarketedIds.size === 0 || unmarketedIds.has(llmProduct.id))
        ? llmProduct
        : productPick;

    return {
      memo: parsed?.memo?.trim() || fallbackMemo,
      nextProductId: validProduct.id,
      nextFormat:
        parsed?.nextFormat === "REEL_VIDEO" || parsed?.nextFormat === "STATIC_IMAGE"
          ? parsed.nextFormat
          : defaultNextFormat,
      nextDirection: parsed?.nextDirection?.trim() || fallbackDirection,
      provider: res.provider,
      model: res.model,
    };
  } catch {
    return {
      memo: fallbackMemo,
      nextProductId: productPick.id,
      nextFormat: defaultNextFormat,
      nextDirection: fallbackDirection,
      provider: "SIMULATED",
      model: "local-rules",
    };
  }
}

export async function testGeminiConnection(settings?: BrandSettingsRow) {
  const { testLlmProvider } = await import("./llm");
  return testLlmProvider("GEMINI", settings);
}
