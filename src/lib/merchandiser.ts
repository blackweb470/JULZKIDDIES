import { generateAndPersistCreative } from "./agent";
import {
  createApprovalItem,
  detectActiveSeasonBanner,
  getApprovalItemById,
  getCreativeById,
  getOrganicPostById,
  getProductById,
  getRawSettings,
  listAdsWithDetails,
  listKidModels,
  listProducts,
  listProjectMemory,
  logAutopilotAction,
  logProjectMemory,
  pickDestination,
  updateApprovalItem,
} from "./db";
import { getCurrentSpendState } from "./guardrails";
import { launchCreativeAsAd } from "./meta";
import { generateOrganicPost, publishOrganicPostToMeta } from "./organic";
import type {
  ActiveSeasonBanner,
  ApprovalQueueItem,
  BrandSettingsRow,
  CreativeFormat,
  OperationMode,
  Product,
  SeasonTag,
} from "./types";

const SEASON_OVERRIDES: Record<SeasonTag, ActiveSeasonBanner> = {
  BACK_TO_SCHOOL: {
    season_tag: "BACK_TO_SCHOOL",
    title: "The Back-to-School Edit",
    subtitle: "Smart shoes, durable backpacks, and fresh school-ready outfits built for comfort from morning bell to playtime.",
    trending_hook: "Back-to-school essentials parents are grabbing early before sizes sell out",
  },
  FESTIVE_PARTY: {
    season_tag: "FESTIVE_PARTY",
    title: "Holiday & Festive Edit",
    subtitle: "Picture-ready outfits, statement shoes, and polished sets for family celebrations and gifting.",
    trending_hook: "The festive kids' outfits turning heads at every family celebration",
  },
  RAINY_OUTERWEAR: {
    season_tag: "RAINY_OUTERWEAR",
    title: "Rain-Ready & Cozy Layers",
    subtitle: "Breathable jackets, sturdy closed-toe shoes, and soft layers made for cool, rainy days.",
    trending_hook: "Weather-ready outfits keeping kids dry, warm, and stylish this week",
  },
  SUMMER: {
    season_tag: "SUMMER",
    title: "Play & Sunshine Drop",
    subtitle: "Lightweight sets, breezy dresses, and comfy sneakers ready for sunny weekends.",
    trending_hook: "Cool, breathable outfits made for sunny playdates and outings",
  },
  FOOTWEAR: {
    season_tag: "FOOTWEAR",
    title: "Kids Footwear Spotlight",
    subtitle: "Durable, cushioned sneakers, sandals, and school shoes engineered for active feet.",
    trending_hook: "Kids' shoes that survive playground runs and still look brand new",
  },
  EVERYDAY: {
    season_tag: "EVERYDAY",
    title: "Everyday Favorites",
    subtitle: "Mix-and-match kidswear staples designed for comfort, washability, and standout style.",
    trending_hook: "Everyday kidswear favorites parents keep coming back for",
  },
};

export function detectCurrentSeasonContext(seasonOverride?: SeasonTag | null): ActiveSeasonBanner {
  if (seasonOverride && SEASON_OVERRIDES[seasonOverride]) {
    return SEASON_OVERRIDES[seasonOverride];
  }
  return detectActiveSeasonBanner();
}

export interface MerchandiserRecommendation {
  product: Product;
  score: number;
  reasons: string[];
  recommended_format: CreativeFormat;
  suggested_hook: string;
}

export function scanCatalogForSeason(params: {
  settings?: BrandSettingsRow;
  seasonOverride?: SeasonTag | null;
  limit?: number;
}): {
  season: ActiveSeasonBanner;
  recommendations: MerchandiserRecommendation[];
} {
  const season = detectCurrentSeasonContext(params.seasonOverride);
  const products = listProducts().filter((p) => p.status === "ACTIVE" && p.in_stock !== false);
  const ads = listAdsWithDetails();
  const memory = listProjectMemory(40);
  const recentPromoTitles = memory
    .filter((m) => m.category === "SEASONAL_SCAN" || m.category === "CONTENT_PUBLISHED")
    .map((m) => m.title.toLowerCase());

  const scored: MerchandiserRecommendation[] = products.map((product) => {
    let score = 20;
    const reasons: string[] = [];

    const tags = product.season_tags ?? ["EVERYDAY"];
    if (tags.includes(season.season_tag)) {
      score += 40;
      reasons.push(`Matches ${season.season_tag.replace(/_/g, " ")} season`);
    }

    const catLow = product.category.toLowerCase();
    const nameLow = product.name.toLowerCase();
    if (season.season_tag === "BACK_TO_SCHOOL" && (catLow.includes("shoe") || catLow.includes("bag") || catLow.includes("backpack") || nameLow.includes("school"))) {
      score += 25;
      reasons.push("High-demand school category");
    }
    if (season.season_tag === "FOOTWEAR" && catLow.includes("shoe")) {
      score += 30;
      reasons.push("Footwear spotlight match");
    }
    if (product.is_new_arrival) {
      score += 18;
      reasons.push("New Arrival freshness boost");
    }
    if (product.is_featured) {
      score += 10;
      reasons.push("Featured hero piece");
    }

    const prodAds = ads.filter((a) => a.product_id === product.id);
    const totalOrders = prodAds.reduce((s, a) => s + a.orders_count, 0);
    if (totalOrders > 0) {
      score += 20;
      reasons.push(`Proven seller (${totalOrders} closed order(s))`);
    }

    const recentlyMentioned = recentPromoTitles.some((t) =>
      t.includes(product.name.toLowerCase().slice(0, 12))
    );
    if (recentlyMentioned) {
      score -= 15;
      reasons.push("Recently promoted — rotated down slightly");
    } else {
      score += 8;
      reasons.push("Fresh — not recently promoted");
    }

    const isShoeOrSet = catLow.includes("shoe") || catLow.includes("set") || catLow.includes("backpack");
    const recommended_format: CreativeFormat = isShoeOrSet ? "REEL_VIDEO" : "STATIC_IMAGE";

    const suggested_hook = `${season.trending_hook}: meet the ${product.name} (${product.price_display}) — sized for ${product.age_group || "kids"}!`;

    return { product, score, reasons, recommended_format, suggested_hook };
  });

  scored.sort((a, b) => b.score - a.score);
  return {
    season,
    recommendations: scored.slice(0, params.limit ?? 8),
  };
}

export async function runSeasonalMerchandising(params: {
  productId?: number | null;
  seasonOverride?: SeasonTag | null;
  includeOrganic?: boolean;
  includePaidAd?: boolean;
  format?: CreativeFormat;
  kidModelId?: number | null;
  forceMode?: OperationMode;
}): Promise<{
  mode: OperationMode;
  season: ActiveSeasonBanner;
  product: Product | null;
  staged: ApprovalQueueItem[];
  executed: string[];
}> {
  const settings = getRawSettings();
  const mode: OperationMode = params.forceMode ?? (settings.operation_mode || "APPROVAL");
  const requireAdApproval =
    params.forceMode === "AUTOPILOT"
      ? false
      : params.forceMode === "APPROVAL"
        ? true
        : mode === "APPROVAL" || settings.require_ad_approval === 1;

  const { season, recommendations } = scanCatalogForSeason({
    settings,
    seasonOverride: params.seasonOverride,
    limit: 6,
  });

  const chosenProduct = params.productId
    ? getProductById(params.productId)
    : recommendations[0]?.product ?? null;

  if (!chosenProduct) {
    throw new Error("No active, in-stock product found in catalog to promote.");
  }

  const format: CreativeFormat =
    params.format ?? recommendations.find((r) => r.product.id === chosenProduct.id)?.recommended_format ?? "STATIC_IMAGE";

  const kidModels = listKidModels().filter((m) => m.active);
  const matchedModel = params.kidModelId
    ? kidModels.find((m) => m.id === params.kidModelId) ?? null
    : kidModels.find((m) => m.gender === chosenProduct.gender || m.gender === "UNISEX") ??
      kidModels[0] ??
      null;

  const reasonSummary = `Season: ${season.title}. Selected "${chosenProduct.name}" (${chosenProduct.category}, ${chosenProduct.age_group || "KIDS"})${matchedModel ? ` with model ref "${matchedModel.name}"` : ""}.`;

  logProjectMemory({
    category: "SEASONAL_SCAN",
    title: `Seasonal Scan: ${chosenProduct.name} (${season.season_tag})`,
    detail: reasonSummary,
    metadata: { product_id: chosenProduct.id, season: season.season_tag, mode },
  });

  logAutopilotAction({
    runId: null,
    actionType: "MERCHANDISER_SCAN",
    reasoning: reasonSummary,
    payload: { product_id: chosenProduct.id, season: season.season_tag, mode },
  });

  const staged: ApprovalQueueItem[] = [];
  const executed: string[] = [];

  // 1. Organic Brand Post (Instagram + Facebook)
  if (params.includeOrganic !== false) {
    const post = await generateOrganicPost({
      productId: chosenProduct.id,
      kidModelId: matchedModel?.id ?? null,
      format,
      customTopic: `${season.title}: ${chosenProduct.name} spotlight`,
      publishToFacebook: true,
    });

    if (mode === "APPROVAL") {
      const item = createApprovalItem({
        item_type: "ORGANIC_POST",
        title: `${season.title} — ${chosenProduct.name} (IG + FB)`,
        summary: post.hook,
        reason: reasonSummary,
        season_tag: season.season_tag,
        product_id: chosenProduct.id,
        organic_post_id: post.id,
        channels: ["INSTAGRAM", "FACEBOOK"],
        payload: { format, kid_model_id: matchedModel?.id ?? null },
      });
      staged.push(item);
      logAutopilotAction({
        runId: null,
        actionType: "APPROVAL_STAGED",
        reasoning: `Staged IG+FB organic post "${post.title}" for human approval.`,
        payload: { approval_id: item.id, organic_post_id: post.id },
      });
    } else {
      const res = await publishOrganicPostToMeta(post.id);
      executed.push(`Published organic ${format} to IG + FB (${res.mode})`);
    }
  }

  // 2. Paid Meta Ad Campaign (Instagram + Facebook)
  if (params.includePaidAd !== false) {
    const destination = pickDestination(settings.default_destination, chosenProduct.id);
    const creative = await generateAndPersistCreative({
      settings,
      product: chosenProduct,
      format,
      destination,
      customDirection: `${season.title} seasonal ad targeting parents (24-45). Focus on ${chosenProduct.name} (${chosenProduct.category}, ${chosenProduct.price_display}). Highlight comfort, durability, and fast doorstep delivery via Terminal Africa.`,
      waitForVeo: false,
    });

    const spend = getCurrentSpendState(settings);
    const budgetCents = Math.min(
      settings.initial_test_budget_cents,
      settings.max_adset_daily_budget_cents,
      Math.max(settings.initial_test_budget_cents, spend.remaining_daily_budget_cents)
    );

    if (requireAdApproval) {
      const item = createApprovalItem({
        item_type: "PAID_AD",
        title: `Paid Ad: ${chosenProduct.name} — ${season.title}`,
        summary: creative.hook,
        reason: `${reasonSummary} Proposed daily test budget: ${(budgetCents / 100).toFixed(2)}.`,
        season_tag: season.season_tag,
        product_id: chosenProduct.id,
        creative_id: creative.id,
        proposed_budget_cents: budgetCents,
        channels: ["INSTAGRAM", "FACEBOOK"],
        payload: { destination, format, budget_cents: budgetCents },
      });
      staged.push(item);
      logAutopilotAction({
        runId: null,
        actionType: "APPROVAL_STAGED",
        creativeId: creative.id,
        reasoning: `Staged paid ad for "${chosenProduct.name}" (${season.season_tag}) awaiting human approval before spending.`,
        payload: { approval_id: item.id, creative_id: creative.id },
      });
    } else if (creative.status === "READY") {
      const launched = await launchCreativeAsAd({
        settings,
        creative,
        dailyBudgetCents: budgetCents,
        runId: null,
      });
      executed.push(`Launched Meta Ad "${launched.ad.name}"`);
      logProjectMemory({
        category: "AD_DECISION",
        title: `Auto-Launched Ad: ${chosenProduct.name}`,
        detail: `Season ${season.season_tag}. Daily budget ${(budgetCents / 100).toFixed(2)}. Destination: ${destination}.`,
      });
    }
  }

  return { mode, season, product: chosenProduct, staged, executed };
}

export async function executeApprovalItem(approvalId: number): Promise<{
  item: ApprovalQueueItem;
  result_message: string;
}> {
  const item = getApprovalItemById(approvalId);
  if (!item) throw new Error("Approval item not found.");
  if (item.status === "EXECUTED") {
    return { item, result_message: "Already approved and executed." };
  }

  const settings = getRawSettings();
  let resultMessage = "Approved and executed.";

  if (item.item_type === "ORGANIC_POST" && item.organic_post_id) {
    const post = getOrganicPostById(item.organic_post_id);
    if (!post) throw new Error("Linked organic post not found.");
    const res = await publishOrganicPostToMeta(post.id);
    resultMessage = `Published "${post.title}" to Instagram & Facebook (${res.mode}).`;
  } else if (item.item_type === "PAID_AD" && item.creative_id) {
    const creative = getCreativeById(item.creative_id);
    if (!creative) throw new Error("Linked creative not found.");
    const budget =
      item.proposed_budget_cents > 0
        ? item.proposed_budget_cents
        : settings.initial_test_budget_cents;
    const launched = await launchCreativeAsAd({
      settings,
      creative,
      dailyBudgetCents: budget,
      runId: null,
    });
    resultMessage = `Launched Meta Ad "${launched.ad.name}" ($${(budget / 100).toFixed(2)}/d).`;
  }

  const updated = updateApprovalItem(item.id, {
    status: "EXECUTED",
    decided_at: new Date().toISOString(),
  })!;

  logAutopilotAction({
    runId: null,
    actionType: "APPROVAL_APPROVED",
    creativeId: item.creative_id,
    reasoning: `Human approved "${item.title}": ${resultMessage}`,
  });

  logProjectMemory({
    category: "APPROVAL_FEEDBACK",
    title: `APPROVED: ${item.title}`,
    detail: `Owner approved and pushed live. ${resultMessage}`,
    metadata: { approval_id: item.id, season_tag: item.season_tag },
  });

  return { item: updated, result_message: resultMessage };
}

export function rejectApprovalItem(approvalId: number, reason: string): ApprovalQueueItem {
  const item = getApprovalItemById(approvalId);
  if (!item) throw new Error("Approval item not found.");
  const note = reason.trim() || "Rejected by owner";
  const updated = updateApprovalItem(item.id, {
    status: "REJECTED",
    feedback_note: note,
    decided_at: new Date().toISOString(),
  })!;

  logAutopilotAction({
    runId: null,
    actionType: "APPROVAL_REJECTED",
    creativeId: item.creative_id,
    reasoning: `Human rejected "${item.title}". Feedback: ${note}`,
  });

  logProjectMemory({
    category: "APPROVAL_FEEDBACK",
    title: `REJECTED: ${item.title}`,
    detail: `Avoid repeating this direction. Owner feedback: ${note}`,
    metadata: { approval_id: item.id, season_tag: item.season_tag },
  });

  return updated;
}
