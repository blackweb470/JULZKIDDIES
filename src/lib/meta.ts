import {
  findActiveCampaign,
  getDb,
  getLatestInsightForAd,
  getRawSettings,
  listMetaHistoricalAds,
  logAutopilotAction,
  logProjectMemory,
  normalizeAdAccountId,
  resolveCredentials,
  upsertMetaHistoricalAd,
  upsertPlaybookRule,
} from "./db";
import { validateNewAdLaunch } from "./guardrails";
import { readStorageFile } from "./storage";
import type {
  AdInsight,
  AdRecord,
  BrandSettingsRow,
  Campaign,
  Creative,
  DestinationType,
  ExecutionMode,
  MetaDiscoveredAssets,
  MetaHistoricalAd,
  ResolvedCredentials,
} from "./types";

interface MetaGraphError {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    error_user_title?: string;
    error_user_msg?: string;
  };
}

async function metaFetch<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Meta API returned non-JSON response (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok) {
    const errObj = json as MetaGraphError;
    const msg = errObj.error?.message || `HTTP ${res.status}`;
    const code = errObj.error?.code ? ` [code ${errObj.error.code}]` : "";
    const subcode = errObj.error?.error_subcode
      ? ` [subcode ${errObj.error.error_subcode}]`
      : "";
    const detail = [errObj.error?.error_user_title, errObj.error?.error_user_msg]
      .filter(Boolean)
      .join(" — ");
    throw new Error(`Meta API Error${code}${subcode}: ${msg}${detail ? ` (${detail})` : ""}`);
  }
  return json as T;
}

function buildGraphUrl(
  creds: ResolvedCredentials,
  endpointPath: string,
  params?: Record<string, string>
): string {
  const version = creds.metaApiVersion || "v22.0";
  const url = new URL(
    `https://graph.facebook.com/${version}/${endpointPath.replace(/^\/+/, "")}`
  );
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
  }
  return url.toString();
}

export async function testMetaConnection(settings?: BrandSettingsRow): Promise<{
  ok: boolean;
  message: string;
  account?: {
    id: string;
    name: string;
    currency: string;
    account_status: number;
    balance: string;
    amount_spent: string;
    spend_cap: string;
  };
  page?: { id: string; name: string };
  instagram?: { id: string; username?: string };
}> {
  const creds = resolveCredentials(settings);
  const actId = normalizeAdAccountId(creds.metaAdAccountId);

  if (!creds.metaAccessToken || !actId) {
    return {
      ok: false,
      message: "Meta Access Token and Ad Account ID (act_...) are required.",
    };
  }

  try {
    const account = await metaFetch<{
      id: string;
      name: string;
      currency: string;
      account_status: number;
      balance?: string;
      amount_spent?: string;
      spend_cap?: string;
    }>(
      buildGraphUrl(creds, `act_${actId}`, {
        fields: "id,name,account_status,currency,amount_spent,spend_cap,balance",
        access_token: creds.metaAccessToken,
      })
    );

    let page: { id: string; name: string } | undefined;
    if (creds.metaPageId) {
      page = await metaFetch<{ id: string; name: string }>(
        buildGraphUrl(creds, creds.metaPageId, {
          fields: "id,name",
          access_token: creds.metaAccessToken,
        })
      );
    }

    let instagram: { id: string; username?: string } | undefined;
    if (creds.metaInstagramUserId) {
      instagram = await metaFetch<{ id: string; username?: string }>(
        buildGraphUrl(creds, creds.metaInstagramUserId, {
          fields: "id,username",
          access_token: creds.metaAccessToken,
        })
      );
    }

    return {
      ok: true,
      message: `Connected to Meta Ad Account "${account.name}" (${account.id}, ${account.currency}).`,
      account: {
        id: account.id,
        name: account.name,
        currency: account.currency,
        account_status: account.account_status,
        balance: account.balance ?? "0",
        amount_spent: account.amount_spent ?? "0",
        spend_cap: account.spend_cap ?? "0",
      },
      page,
      instagram,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Meta connection failed.",
    };
  }
}

export async function ensureMessagingCampaign(
  settings: BrandSettingsRow,
  destination: DestinationType,
  mode: ExecutionMode
): Promise<Campaign> {
  const existing = findActiveCampaign(destination, mode);
  if (existing) return existing;

  const db = getDb();
  const destShort = destination === "WHATSAPP" ? "WA" : "IGDM";
  const name = `Starex • ${settings.brand_name} • ${destShort} (${mode})`;
  const objective = "OUTCOME_ENGAGEMENT";

  let metaCampaignId = `sim_camp_${destShort.toLowerCase()}_${Date.now()}`;

  if (mode === "LIVE") {
    const creds = resolveCredentials(settings);
    const actId = normalizeAdAccountId(creds.metaAdAccountId);
    if (!creds.metaAccessToken || !actId) {
      throw new Error("Meta Access Token and Ad Account ID are required in LIVE mode.");
    }

    const body = new URLSearchParams({
      name,
      objective,
      status: "ACTIVE",
      special_ad_categories: "[]",
      is_adset_budget_sharing_enabled: "false",
      access_token: creds.metaAccessToken,
    });

    const res = await metaFetch<{ id: string }>(
      buildGraphUrl(creds, `act_${actId}/campaigns`),
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      }
    );
    metaCampaignId = res.id;
  }

  const info = db
    .prepare(
      `
      INSERT INTO campaigns (meta_campaign_id, name, objective, destination, status, mode)
      VALUES (?, ?, ?, ?, 'ACTIVE', ?)
    `
    )
    .run(metaCampaignId, name, objective, destination, mode);

  return db
    .prepare("SELECT * FROM campaigns WHERE id = ?")
    .get(Number(info.lastInsertRowid)) as unknown as Campaign;
}

async function uploadImageToMeta(
  creds: ResolvedCredentials,
  actId: string,
  imagePath: string
): Promise<string> {
  const file = await readStorageFile(imagePath);
  let uploadBuf: Buffer = file.buffer;
  let uploadMime = file.mimeType || "image/jpeg";
  let uploadName = imagePath.split("/").pop() || "creative.jpg";

  // Meta Marketing API /adimages ONLY accepts JPEG/PNG (rejects .webp/.avif with subcode 1487411).
  // Automatically convert any non-JPEG/PNG image to crisp JPEG before uploading!
  const isAlreadyMetaSafe =
    (uploadMime === "image/jpeg" || uploadMime === "image/png") &&
    /\.(jpe?g|png)$/i.test(uploadName);

  if (!isAlreadyMetaSafe) {
    const sharpMod = await import("sharp");
    const sharpFn = sharpMod.default;
    uploadBuf = await sharpFn(file.buffer).jpeg({ quality: 92 }).toBuffer();
    uploadMime = "image/jpeg";
    uploadName = `${uploadName.replace(/\.[^.]+$/, "")}.jpg`;
  }

  const blob = new Blob([new Uint8Array(uploadBuf)], { type: uploadMime });
  const form = new FormData();
  form.append("filename", blob, uploadName);
  form.append("access_token", creds.metaAccessToken!);

  const res = await metaFetch<{
    images?: Record<string, { hash: string }>;
  }>(buildGraphUrl(creds, `act_${actId}/adimages`), {
    method: "POST",
    body: form,
  });

  const firstKey = Object.keys(res.images ?? {})[0];
  const hash = firstKey ? res.images?.[firstKey]?.hash : undefined;
  if (!hash) {
    throw new Error("Meta /adimages upload succeeded but returned no image hash.");
  }
  return hash;
}

async function uploadVideoToMeta(
  creds: ResolvedCredentials,
  actId: string,
  videoPath: string,
  title: string
): Promise<string> {
  const file = await readStorageFile(videoPath);
  const blob = new Blob([new Uint8Array(file.buffer)], { type: "video/mp4" });
  const form = new FormData();
  form.append("source", blob, videoPath.split("/").pop() || "reel.mp4");
  form.append("title", title);
  form.append("access_token", creds.metaAccessToken!);

  const res = await metaFetch<{ id: string }>(
    buildGraphUrl(creds, `act_${actId}/advideos`),
    {
      method: "POST",
      body: form,
    }
  );

  const videoId = res.id;
  // Poll until Meta finishes processing the video (up to 90s)
  for (let i = 0; i < 18; i += 1) {
    await new Promise((r) => setTimeout(r, 5000));
    const statusRes = await metaFetch<{
      status?: { video_status?: string };
    }>(
      buildGraphUrl(creds, videoId, {
        fields: "status",
        access_token: creds.metaAccessToken!,
      })
    );
    const st = statusRes.status?.video_status;
    if (st === "ready") return videoId;
    if (st === "error") {
      throw new Error(`Meta failed to process uploaded video (${videoId}).`);
    }
  }
  return videoId;
}

export async function launchCreativeAsAd(params: {
  settings: BrandSettingsRow;
  creative: Creative;
  dailyBudgetCents: number;
  runId?: number | null;
}): Promise<{ ad: AdRecord; metaPayloadPreview: Record<string, unknown> }> {
  const { settings, creative, dailyBudgetCents, runId = null } = params;

  // HARD GUARDRAIL CHECK — cannot be bypassed
  validateNewAdLaunch(settings, dailyBudgetCents);

  const mode = settings.execution_mode;
  const campaign = await ensureMessagingCampaign(
    settings,
    creative.destination,
    mode
  );

  let countries: string[] = ["NG"];
  let genders: number[] = [1, 2];
  try {
    countries = JSON.parse(settings.target_countries_json || '["NG"]');
    if (!Array.isArray(countries) || countries.length === 0) countries = ["NG"];
    genders = JSON.parse(settings.genders_json || "[1,2]");
  } catch {
    countries = ["NG"];
    genders = [1, 2];
  }

  const targeting = {
    geo_locations: { countries },
    age_min: settings.age_min,
    age_max: settings.age_max,
    genders,
    publisher_platforms: ["instagram"],
    instagram_positions: ["stream", "story", "reels"],
    targeting_automation: { advantage_audience: 0 },
  };

  const creds = resolveCredentials(settings);
  const cleanWa = (settings.whatsapp_number || "").replace(/[^0-9]/g, "");
  const publicBase = (settings.public_base_url || "https://julzkiddies.com").replace(/\/+$/, "");
  const isWebsite = creative.destination === "WEBSITE";
  const ctaType =
    creative.destination === "WHATSAPP"
      ? "WHATSAPP_MESSAGE"
      : isWebsite
        ? "SHOP_NOW"
        : "INSTAGRAM_MESSAGE";
  const ctaLink =
    creative.destination === "WHATSAPP"
      ? `https://wa.me/${cleanWa || "2348125135262"}`
      : isWebsite
        ? `${publicBase}/store/${creative.product_id}?utm_source=meta&utm_medium=paid&utm_campaign=julz_creative_${creative.id}`
        : "https://www.instagram.com/julz_kiddies/";

  const adSetPayload = {
    name: `AdSet • ${creative.angle} • ${creative.format === "REEL_VIDEO" ? "Reel" : "Photo"}`,
    campaign_id: campaign.meta_campaign_id,
    daily_budget: dailyBudgetCents,
    billing_event: "IMPRESSIONS",
    optimization_goal: isWebsite ? "OFFSITE_CONVERSIONS" : "CONVERSATIONS",
    destination_type: creative.destination,
    promoted_object: isWebsite && settings.meta_pixel_id
      ? { pixel_id: settings.meta_pixel_id, custom_event_type: "PURCHASE" }
      : { page_id: creds.metaPageId || "YOUR_PAGE_ID" },
    targeting,
    status: "ACTIVE",
  };

  // Meta Marketing API v22.0 compliant: uses instagram_user_id (NOT instagram_actor_id)
  const creativeSpecPreview =
    creative.format === "REEL_VIDEO"
      ? {
          page_id: creds.metaPageId || "YOUR_PAGE_ID",
          instagram_user_id: creds.metaInstagramUserId || "YOUR_IG_USER_ID",
          video_data: {
            video_id: "<UPLOADED_VIDEO_ID>",
            image_hash: "<THUMBNAIL_IMAGE_HASH>",
            message: creative.primary_text,
            title: creative.headline,
            call_to_action: {
              type: ctaType,
              value: { link: ctaLink },
            },
          },
        }
      : {
          page_id: creds.metaPageId || "YOUR_PAGE_ID",
          instagram_user_id: creds.metaInstagramUserId || "YOUR_IG_USER_ID",
          link_data: {
            image_hash: "<UPLOADED_IMAGE_HASH>",
            link: ctaLink,
            message: creative.primary_text,
            name: creative.headline,
            call_to_action: {
              type: ctaType,
              value: { link: ctaLink },
            },
          },
        };

  let metaAdSetId = `sim_adset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let metaCreativeId = `sim_cr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let metaAdId = `sim_ad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (mode === "LIVE") {
    const actId = normalizeAdAccountId(creds.metaAdAccountId);
    if (
      !creds.metaAccessToken ||
      !actId ||
      !creds.metaPageId ||
      !creds.metaInstagramUserId
    ) {
      throw new Error(
        "LIVE Meta launch requires Meta Access Token, Ad Account ID, Page ID, and Instagram User ID."
      );
    }

    if (!creative.image_path) {
      throw new Error("Creative is missing generated image asset.");
    }

    // 1. Upload media assets
    const imageHash = await uploadImageToMeta(creds, actId, creative.image_path);
    let videoId: string | null = null;
    if (creative.format === "REEL_VIDEO") {
      if (!creative.video_path) {
        throw new Error(
          "Reel creative does not have a rendered MP4 video yet. Generate with Veo 3.1 first."
        );
      }
      videoId = await uploadVideoToMeta(
        creds,
        actId,
        creative.video_path,
        creative.headline
      );
    }

    // 2. Create Ad Set
    const adSetBody = new URLSearchParams({
      name: adSetPayload.name,
      campaign_id: campaign.meta_campaign_id,
      daily_budget: String(dailyBudgetCents),
      billing_event: "IMPRESSIONS",
      bid_strategy: "LOWEST_COST_WITHOUT_CAP",
      optimization_goal: "CONVERSATIONS",
      destination_type: creative.destination,
      promoted_object: JSON.stringify({ page_id: creds.metaPageId }),
      targeting: JSON.stringify(targeting),
      status: "ACTIVE",
      access_token: creds.metaAccessToken,
    });
    const adSetRes = await metaFetch<{ id: string }>(
      buildGraphUrl(creds, `act_${actId}/adsets`),
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: adSetBody.toString(),
      }
    );
    metaAdSetId = adSetRes.id;

    // 3. Create Ad Creative (v22.0 instagram_user_id)
    const objectStorySpec =
      creative.format === "REEL_VIDEO" && videoId
        ? {
            page_id: creds.metaPageId,
            instagram_user_id: creds.metaInstagramUserId,
            video_data: {
              video_id: videoId,
              image_hash: imageHash,
              message: creative.primary_text,
              title: creative.headline,
              call_to_action: {
                type: ctaType,
                value: { link: ctaLink },
              },
            },
          }
        : {
            page_id: creds.metaPageId,
            instagram_user_id: creds.metaInstagramUserId,
            link_data: {
              image_hash: imageHash,
              link: ctaLink,
              message: creative.primary_text,
              name: creative.headline,
              call_to_action: {
                type: ctaType,
                value: { link: ctaLink },
              },
            },
          };

    const creativeBody = new URLSearchParams({
      name: `Creative #${creative.id} • ${creative.angle}`,
      object_story_spec: JSON.stringify(objectStorySpec),
      access_token: creds.metaAccessToken,
    });
    const creativeRes = await metaFetch<{ id: string }>(
      buildGraphUrl(creds, `act_${actId}/adcreatives`),
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: creativeBody.toString(),
      }
    );
    metaCreativeId = creativeRes.id;

    // 4. Create Ad
    const adBody = new URLSearchParams({
      name: `${creative.product_name || "Garment"} • ${creative.angle} • ${creative.format === "REEL_VIDEO" ? "Reel" : "Photo"}`,
      adset_id: metaAdSetId,
      creative: JSON.stringify({ creative_id: metaCreativeId }),
      status: "ACTIVE",
      access_token: creds.metaAccessToken,
    });
    const adRes = await metaFetch<{ id: string }>(
      buildGraphUrl(creds, `act_${actId}/ads`),
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: adBody.toString(),
      }
    );
    metaAdId = adRes.id;
  }

  const db = getDb();
  const adName = `${creative.product_name || "Item"} • ${creative.angle} (${creative.format === "REEL_VIDEO" ? "Reel" : "Photo"})`;
  const info = db
    .prepare(
      `
      INSERT INTO ads (
        creative_id, product_id, campaign_id, meta_adset_id, meta_creative_id, meta_ad_id,
        name, destination, format, daily_budget_cents, status, mode
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)
    `
    )
    .run(
      creative.id,
      creative.product_id,
      campaign.id,
      metaAdSetId,
      metaCreativeId,
      metaAdId,
      adName,
      creative.destination,
      creative.format,
      dailyBudgetCents,
      mode
    );

  db.prepare("UPDATE creatives SET status = 'LAUNCHED' WHERE id = ?").run(
    creative.id
  );

  const ad = db
    .prepare("SELECT * FROM ads WHERE id = ?")
    .get(Number(info.lastInsertRowid)) as unknown as AdRecord;

  const metaPayloadPreview = {
    api_version: creds.metaApiVersion,
    mode,
    campaign: {
      id: campaign.meta_campaign_id,
      objective: campaign.objective,
    },
    adset: adSetPayload,
    adcreative: {
      object_story_spec: creativeSpecPreview,
    },
    ad: {
      id: metaAdId,
      status: "ACTIVE",
    },
  };

  logAutopilotAction({
    runId,
    actionType: "LAUNCH_AD",
    adId: ad.id,
    creativeId: creative.id,
    reasoning: `Launched ${mode === "LIVE" ? "LIVE Meta" : "Simulated"} ${creative.format === "REEL_VIDEO" ? "9:16 Reel" : "4:5 Photo"} ad "${adName}" targeting ${creative.destination === "WHATSAPP" ? "WhatsApp" : "Instagram DMs"} at $${(dailyBudgetCents / 100).toFixed(2)}/day.`,
    payload: metaPayloadPreview,
  });

  return { ad, metaPayloadPreview };
}

export async function pauseMetaAd(
  metaAdId: string,
  mode: ExecutionMode
): Promise<void> {
  if (mode === "SIMULATION") return;
  const creds = resolveCredentials(getRawSettings());
  if (!creds.metaAccessToken) {
    throw new Error("Meta Access Token missing — cannot pause live ad.");
  }
  const body = new URLSearchParams({
    status: "PAUSED",
    access_token: creds.metaAccessToken,
  });
  await metaFetch(buildGraphUrl(creds, metaAdId), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
}

export async function resumeMetaAd(
  metaAdId: string,
  mode: ExecutionMode
): Promise<void> {
  if (mode === "SIMULATION") return;
  const creds = resolveCredentials(getRawSettings());
  if (!creds.metaAccessToken) {
    throw new Error("Meta Access Token missing — cannot resume live ad.");
  }
  const body = new URLSearchParams({
    status: "ACTIVE",
    access_token: creds.metaAccessToken,
  });
  await metaFetch(buildGraphUrl(creds, metaAdId), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
}

export async function updateMetaAdSetBudget(
  metaAdSetId: string,
  newDailyBudgetCents: number,
  mode: ExecutionMode
): Promise<void> {
  if (mode === "SIMULATION") return;
  const creds = resolveCredentials(getRawSettings());
  if (!creds.metaAccessToken) {
    throw new Error("Meta Access Token missing — cannot update live budget.");
  }
  const body = new URLSearchParams({
    daily_budget: String(newDailyBudgetCents),
    access_token: creds.metaAccessToken,
  });
  await metaFetch(buildGraphUrl(creds, metaAdSetId), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
}

function hashQualityFactor(ad: AdRecord): number {
  // Deterministic per-ad quality factor (0.35 to 1.85) so simulation reliably yields winners & losers
  const seed = (ad.id * 73 + ad.creative_id * 37) % 100;
  const formatBonus = ad.format === "REEL_VIDEO" ? 0.2 : 0.0;
  if (seed < 32) return 0.45 + formatBonus * 0.3; // likely loser
  if (seed > 62) return 1.45 + formatBonus; // likely winner
  return 0.95 + formatBonus * 0.5; // mid performer
}

export async function syncInsightsForActiveAds(
  settings: BrandSettingsRow
): Promise<AdInsight[]> {
  const db = getDb();
  const activeAds = db
    .prepare("SELECT * FROM ads WHERE status = 'ACTIVE'")
    .all() as unknown as AdRecord[];

  if (activeAds.length === 0) return [];

  const inserted: AdInsight[] = [];
  const mode = settings.execution_mode;

  if (mode === "LIVE") {
    const creds = resolveCredentials(settings);
    const actId = normalizeAdAccountId(creds.metaAdAccountId);
    if (!creds.metaAccessToken || !actId) {
      throw new Error("Meta credentials missing for live insights sync.");
    }

    const res = await metaFetch<{
      data?: Array<{
        ad_id: string;
        spend?: string;
        impressions?: string;
        reach?: string;
        frequency?: string;
        clicks?: string;
        ctr?: string;
        cpc?: string;
        cpm?: string;
        outbound_clicks?: Array<{ action_type: string; value: string }>;
        outbound_clicks_ctr?: Array<{ action_type: string; value: string }>;
        video_thruplay_watched_actions?: Array<{ action_type: string; value: string }>;
        actions?: Array<{ action_type: string; value: string }>;
        cost_per_action_type?: Array<{ action_type: string; value: string }>;
      }>;
    }>(
      buildGraphUrl(creds, `act_${actId}/insights`, {
        level: "ad",
        date_preset: "last_7d",
        fields:
          "ad_id,ad_name,spend,impressions,reach,frequency,clicks,ctr,cpc,cpm,outbound_clicks,outbound_clicks_ctr,actions,video_thruplay_watched_actions,cost_per_action_type",
        limit: "200",
        access_token: creds.metaAccessToken,
      })
    );

    const byMetaId = new Map((res.data ?? []).map((row) => [row.ad_id, row]));

    for (const ad of activeAds) {
      const row = byMetaId.get(ad.meta_ad_id);
      if (!row) continue;

      const spendCents = Math.round(parseFloat(row.spend || "0") * 100);
      const impressions = parseInt(row.impressions || "0", 10);
      const reach = parseInt(row.reach || "0", 10);
      const frequency =
        parseFloat(row.frequency || "0") ||
        (reach > 0 ? Number((impressions / reach).toFixed(2)) : 0);
      const clicks = parseInt(row.clicks || "0", 10);
      const ctr = parseFloat(row.ctr || "0");
      const outboundClicks = parseInt(row.outbound_clicks?.[0]?.value || "0", 10) || clicks;
      const outboundCtr =
        parseFloat(row.outbound_clicks_ctr?.[0]?.value || "0") ||
        (impressions > 0 ? Number(((outboundClicks / impressions) * 100).toFixed(2)) : ctr);
      const cpcCents = Math.round(parseFloat(row.cpc || "0") * 100);
      const cpmCents = Math.round(parseFloat(row.cpm || "0") * 100);

      const video3sAction = (row.actions ?? []).find(
        (a) => a.action_type === "video_view"
      );
      const video3sViews = video3sAction ? parseInt(video3sAction.value || "0", 10) : 0;
      const videoThruplays = parseInt(
        row.video_thruplay_watched_actions?.[0]?.value || "0",
        10
      );
      const hookRatePct =
        impressions > 0 && video3sViews > 0
          ? Number(((video3sViews / impressions) * 100).toFixed(1))
          : 0;
      const holdRatePct =
        video3sViews > 0 && videoThruplays > 0
          ? Number(((videoThruplays / video3sViews) * 100).toFixed(1))
          : 0;

      const chatAction = (row.actions ?? []).find((a) =>
        a.action_type.includes("messaging_conversation_started")
      );
      const conversations = chatAction ? parseInt(chatAction.value || "0", 10) : 0;
      const cpaCents =
        conversations > 0 ? Math.round(spendCents / conversations) : null;

      const info = db
        .prepare(
          `
          INSERT INTO ad_insights (
            ad_id, spend_cents, impressions, reach, frequency, clicks, ctr,
            outbound_clicks, outbound_ctr, cpc_cents, cpm_cents,
            video_3s_views, video_thruplays, hook_rate_pct, hold_rate_pct,
            conversations_started, cost_per_conversation_cents, raw_json
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          ad.id,
          spendCents,
          impressions,
          reach,
          Number(frequency.toFixed(2)),
          clicks,
          ctr,
          outboundClicks,
          Number(outboundCtr.toFixed(2)),
          cpcCents,
          cpmCents,
          video3sViews,
          videoThruplays,
          hookRatePct,
          holdRatePct,
          conversations,
          cpaCents,
          JSON.stringify(row)
        );
      inserted.push(
        db
          .prepare("SELECT * FROM ad_insights WHERE id = ?")
          .get(Number(info.lastInsertRowid)) as unknown as AdInsight
      );
    }

    return inserted;
  }

  // SIMULATION mode — advance each active ad realistically
  for (const ad of activeAds) {
    const prev = getLatestInsightForAd(ad.id);
    const quality = hashQualityFactor(ad);
    const spendStepCents = Math.max(
      250,
      Math.round(ad.daily_budget_cents * (0.45 + Math.random() * 0.35))
    );
    const newSpend = (prev?.spend_cents ?? 0) + spendStepCents;
    const cpm = 800 + Math.round(Math.random() * 450); // $8-$12.50 CPM
    const deltaImpressions = Math.max(
      120,
      Math.round((spendStepCents / cpm) * 1000)
    );
    const newImpressions = (prev?.impressions ?? 0) + deltaImpressions;
    const newReach = Math.round(newImpressions * (0.72 + Math.random() * 0.16));
    const newFrequency =
      newReach > 0 ? Number((newImpressions / newReach).toFixed(2)) : 1.0;

    const ctrRatio = Math.max(0.004, Math.min(0.048, 0.014 * quality));
    const deltaClicks = Math.max(1, Math.round(deltaImpressions * ctrRatio));
    const newClicks = (prev?.clicks ?? 0) + deltaClicks;
    const newCtr = newImpressions > 0 ? (newClicks / newImpressions) * 100 : 0;
    const newOutboundClicks = Math.max(1, Math.round(newClicks * 0.78));
    const newOutboundCtr =
      newImpressions > 0 ? Number(((newOutboundClicks / newImpressions) * 100).toFixed(2)) : 0;
    const newCpcCents = newClicks > 0 ? Math.round(newSpend / newClicks) : 0;
    const newCpmCents =
      newImpressions > 0 ? Math.round((newSpend / newImpressions) * 1000) : 0;

    // Video creative diagnostics (Thumbstop / Hook Rate & Hold Rate)
    const simHookRatio = Math.max(0.14, Math.min(0.46, 0.24 * quality + (Math.random() * 0.06 - 0.03)));
    const simHoldRatio = Math.max(0.08, Math.min(0.38, 0.19 * quality + (Math.random() * 0.05 - 0.025)));
    const newVideo3s = Math.round(newImpressions * simHookRatio);
    const newThruplays = Math.round(newVideo3s * simHoldRatio);
    const newHookRate = newImpressions > 0 ? Number(((newVideo3s / newImpressions) * 100).toFixed(1)) : 0;
    const newHoldRate = newVideo3s > 0 ? Number(((newThruplays / newVideo3s) * 100).toFixed(1)) : 0;

    const convRate = quality < 0.7 ? 0.04 : quality > 1.3 ? 0.24 : 0.12;
    const deltaConv =
      quality < 0.6 && newSpend > 500
        ? Math.random() < 0.25
          ? 1
          : 0
        : Math.max(
            0,
            Math.round(deltaClicks * convRate * (0.75 + Math.random() * 0.5))
          );
    const newConv = (prev?.conversations_started ?? 0) + deltaConv;
    const newCpa = newConv > 0 ? Math.round(newSpend / newConv) : null;

    const info = db
      .prepare(
        `
        INSERT INTO ad_insights (
          ad_id, spend_cents, impressions, reach, frequency, clicks, ctr,
          outbound_clicks, outbound_ctr, cpc_cents, cpm_cents,
          video_3s_views, video_thruplays, hook_rate_pct, hold_rate_pct,
          conversations_started, cost_per_conversation_cents, raw_json
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        ad.id,
        newSpend,
        newImpressions,
        newReach,
        newFrequency,
        newClicks,
        Number(newCtr.toFixed(2)),
        newOutboundClicks,
        newOutboundCtr,
        newCpcCents,
        newCpmCents,
        newVideo3s,
        newThruplays,
        newHookRate,
        newHoldRate,
        newConv,
        newCpa,
        JSON.stringify({ simulated: true, quality_factor: Number(quality.toFixed(2)) })
      );

    inserted.push(
      db
        .prepare("SELECT * FROM ad_insights WHERE id = ?")
        .get(Number(info.lastInsertRowid)) as unknown as AdInsight
    );
  }

  return inserted;
}

export async function pauseActiveAdsForProduct(
  productId: number,
  reason = "Product is out of stock"
): Promise<number> {
  const db = getDb();
  const activeAds = db
    .prepare("SELECT * FROM ads WHERE product_id = ? AND status = 'ACTIVE'")
    .all(productId) as unknown as AdRecord[];

  let paused = 0;
  for (const ad of activeAds) {
    try {
      await pauseMetaAd(ad.meta_ad_id, ad.mode);
    } catch (err) {
      console.error("[Stock-Out Auto-Pause] Meta pause failed:", err);
    }
    db.prepare("UPDATE ads SET status = 'PAUSED' WHERE id = ?").run(ad.id);
    logAutopilotAction({
      runId: null,
      actionType: "AUTO_PAUSE_OUT_OF_STOCK",
      adId: ad.id,
      creativeId: ad.creative_id,
      reasoning: `Auto-paused "${ad.name}" — ${reason}. Protected budget from wasted spend on sold-out inventory.`,
    });
    logProjectMemory({
      category: "AD_DECISION",
      title: `Stock-Out Protection Paused "${ad.name}"`,
      detail: reason,
      metadata: { ad_id: ad.id, product_id: productId },
    });
    paused += 1;
  }
  return paused;
}

export async function discoverMetaAssets(
  settings?: BrandSettingsRow
): Promise<MetaDiscoveredAssets> {
  const creds = resolveCredentials(settings);
  if (!creds.metaAccessToken) {
    return {
      ok: false,
      message: "Save your Meta System User Access Token first, then click Auto-Discover.",
      ad_accounts: [],
      pages: [],
    };
  }

  try {
    const accountsRes = await metaFetch<{
      data?: Array<{
        id: string;
        name: string;
        currency: string;
        account_status: number;
        balance?: string;
        amount_spent?: string;
      }>;
    }>(
      buildGraphUrl(creds, "me/adaccounts", {
        fields: "id,name,currency,account_status,balance,amount_spent",
        limit: "25",
        access_token: creds.metaAccessToken,
      })
    );

    const pagesRes = await metaFetch<{
      data?: Array<{
        id: string;
        name: string;
        instagram_business_account?: { id: string; username?: string };
      }>;
    }>(
      buildGraphUrl(creds, "me/accounts", {
        fields: "id,name,instagram_business_account{id,username}",
        limit: "25",
        access_token: creds.metaAccessToken,
      })
    );

    const ad_accounts = (accountsRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      currency: a.currency,
      account_status: a.account_status,
      balance: a.balance ?? "0",
      amount_spent: a.amount_spent ?? "0",
    }));

    const pages = (pagesRes.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      instagram_business_account: p.instagram_business_account ?? null,
    }));

    return {
      ok: true,
      message: `Found ${ad_accounts.length} Ad Account(s) and ${pages.length} Facebook Page(s). Click any item below to fill your IDs automatically.`,
      ad_accounts,
      pages,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to auto-discover Meta assets.",
      ad_accounts: [],
      pages: [],
    };
  }
}

export async function importHistoricalMetaAds(params: {
  settings?: BrandSettingsRow;
  datePreset?: "last_30d" | "last_90d" | "maximum";
  demo?: boolean;
}): Promise<{
  ok: boolean;
  imported_count: number;
  source: "META_LIVE" | "SIMULATED_SAMPLE";
  message: string;
  ads: MetaHistoricalAd[];
}> {
  const s = params.settings ?? getRawSettings();
  const datePreset = params.datePreset ?? "last_90d";
  const creds = resolveCredentials(s);
  const actId = normalizeAdAccountId(creds.metaAdAccountId);

  if (creds.metaAccessToken && actId && !params.demo) {
    const adsRes = await metaFetch<{
      data?: Array<{
        id: string;
        name: string;
        status?: string;
        effective_status?: string;
        creative?: { title?: string; body?: string; thumbnail_url?: string };
      }>;
    }>(
      buildGraphUrl(creds, `act_${actId}/ads`, {
        fields: "id,name,status,effective_status,creative{title,body,thumbnail_url}",
        limit: "50",
        access_token: creds.metaAccessToken,
      })
    );

    const insRes = await metaFetch<{
      data?: Array<{
        ad_id: string;
        spend?: string;
        impressions?: string;
        clicks?: string;
        ctr?: string;
        actions?: Array<{ action_type: string; value: string }>;
      }>;
    }>(
      buildGraphUrl(creds, `act_${actId}/insights`, {
        level: "ad",
        date_preset: datePreset,
        fields: "ad_id,ad_name,spend,impressions,clicks,ctr,actions",
        limit: "100",
        access_token: creds.metaAccessToken,
      })
    );

    const insById = new Map((insRes.data ?? []).map((r) => [r.ad_id, r]));
    let count = 0;

    for (const ad of adsRes.data ?? []) {
      const ins = insById.get(ad.id);
      const spendCents = Math.round(parseFloat(ins?.spend || "0") * 100);
      const impressions = parseInt(ins?.impressions || "0", 10);
      const clicks = parseInt(ins?.clicks || "0", 10);
      const ctr = parseFloat(ins?.ctr || "0");
      const convAction = (ins?.actions ?? []).find((a) =>
        a.action_type.includes("messaging_conversation_started")
      );
      const purchAction = (ins?.actions ?? []).find(
        (a) => a.action_type === "purchase" || a.action_type.includes("omni_purchase")
      );
      const convs = convAction ? parseInt(convAction.value || "0", 10) : 0;
      const purchases = purchAction ? parseInt(purchAction.value || "0", 10) : 0;
      const cpa = convs > 0 ? Math.round(spendCents / convs) : null;

      upsertMetaHistoricalAd({
        meta_ad_id: ad.id,
        name: ad.name,
        status: ad.effective_status || ad.status || "PAUSED",
        creative_body: ad.creative?.body || "",
        creative_title: ad.creative?.title || "",
        thumbnail_url: ad.creative?.thumbnail_url || null,
        spend_cents: spendCents,
        impressions,
        clicks,
        ctr: Number(ctr.toFixed(2)),
        conversations_started: convs,
        purchases,
        cost_per_conversation_cents: cpa,
        date_preset: datePreset,
        raw_json: JSON.stringify({ ad, insight: ins ?? null }),
      });
      count += 1;
    }

    const all = listMetaHistoricalAds(100);
    if (all[0] && all[0].conversations_started > 0) {
      upsertPlaybookRule({
        rule_type: "WINNING_PATTERN",
        title: `Historical Meta Leader: ${all[0].name.slice(0, 60)}`,
        evidence: `Imported ${datePreset}: $${(all[0].spend_cents / 100).toFixed(2)} spend, ${all[0].ctr}% CTR, ${all[0].conversations_started} chats.`,
        confidence: 0.92,
      });
    }

    logAutopilotAction({
      runId: null,
      actionType: "META_HISTORY_IMPORT",
      reasoning: `Imported ${count} historical Meta ads (${datePreset}) from act_${actId} into AI memory & playbook.`,
      payload: { count, date_preset: datePreset, source: "META_LIVE" },
    });

    return {
      ok: true,
      imported_count: count,
      source: "META_LIVE",
      message: `Imported ${count} past Meta ads (${datePreset}). AI agents now see your historical performance.`,
      ads: all,
    };
  }

  // Simulated sample history (only when explicitly requested in Simulation mode)
  if (!params.demo || s.execution_mode === "LIVE") {
    return {
      ok: false,
      imported_count: 0,
      source: "META_LIVE",
      message: "Connect your Meta System User Token & Ad Account ID first to import live history.",
      ads: listMetaHistoricalAds(100),
    };
  }

  const samples = [
    {
      meta_ad_id: "sim_hist_1",
      name: "[SIMULATED HISTORY] Mirror Try-On Hoodie Reel",
      status: "PAUSED",
      creative_body: "Stop wearing thin hoodies — 480gsm heavy cotton drop. DM 'FIT' with your height for sizing.",
      creative_title: "DM to Order • $72",
      spend_cents: 8400,
      impressions: 9200,
      clicks: 248,
      ctr: 2.7,
      conversations_started: 31,
      purchases: 7,
      cost_per_conversation_cents: 271,
    },
    {
      meta_ad_id: "sim_hist_2",
      name: "[SIMULATED HISTORY] Studio White-BG Flat Lay",
      status: "PAUSED",
      creative_body: "New drop available now. Shop today.",
      creative_title: "New Collection",
      spend_cents: 4200,
      impressions: 5100,
      clicks: 38,
      ctr: 0.75,
      conversations_started: 3,
      purchases: 0,
      cost_per_conversation_cents: 1400,
    },
    {
      meta_ad_id: "sim_hist_3",
      name: "[SIMULATED HISTORY] Street Walk WhatsApp CTA",
      status: "PAUSED",
      creative_body: "Built for weekend runs & late nights. Tap WhatsApp to lock your size before restock.",
      creative_title: "WhatsApp Sizing Help",
      spend_cents: 6100,
      impressions: 6800,
      clicks: 152,
      ctr: 2.24,
      conversations_started: 19,
      purchases: 4,
      cost_per_conversation_cents: 321,
    },
  ];

  for (const row of samples) {
    upsertMetaHistoricalAd({ ...row, date_preset: datePreset });
  }

  upsertPlaybookRule({
    rule_type: "WINNING_PATTERN",
    title: "Historical: Mirror Try-On Reel beats Studio Flat Lay 3.6x CTR",
    evidence: "Past sample history: Mirror Try-On Reel hit 2.70% CTR & 7 sales vs Studio Flat Lay 0.75% CTR & 0 sales.",
    confidence: 0.89,
  });
  upsertPlaybookRule({
    rule_type: "AVOID_PATTERN",
    title: "Historical: Generic white-background studio ads waste spend",
    evidence: "Past sample history: $42 spent for only 3 chats ($14.00/chat) and 0 orders.",
    confidence: 0.86,
  });

  logAutopilotAction({
    runId: null,
    actionType: "META_HISTORY_IMPORT",
    reasoning: "Loaded 3 simulated historical Meta ads into memory so the AI demonstrates past-winner learning.",
    payload: { count: samples.length, source: "SIMULATED_SAMPLE" },
  });

  return {
    ok: true,
    imported_count: samples.length,
    source: "SIMULATED_SAMPLE",
    message: "Loaded 3 sample historical Meta ads & extracted 2 playbook rules.",
    ads: listMetaHistoricalAds(100),
  };
}
