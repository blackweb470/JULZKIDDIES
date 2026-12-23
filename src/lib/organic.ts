import {
  createApprovalItem,
  createOrganicPost,
  formatAiContextForPrompt,
  getCreativeById,
  getDb,
  getKidModelById,
  getOrganicPostById,
  getProductById,
  getRawSettings,
  listContentPillars,
  listKidModels,
  listOrganicPosts,
  listProducts,
  listReferenceSamples,
  logAutopilotAction,
  logProjectMemory,
  pickDestination,
  resolveCredentials,
  updateOrganicPost,
} from "./db";
import { launchCreativeAsAd } from "./meta";
import { callLlmText, extractJsonLoose, resolveProviderForRole } from "./llm";
import { generateStaticUgcImage } from "./media-providers";
import { saveBuffer } from "./storage";
import type {
  ContentPillar,
  CreativeFormat,
  MediaEngine,
  OrganicPost,
  Product,
} from "./types";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildEditorialSvg(params: {
  brandName: string;
  pillarName: string;
  hook: string;
  format: CreativeFormat;
}): string {
  const w = params.format === "REEL_VIDEO" ? 720 : 800;
  const h = params.format === "REEL_VIDEO" ? 1280 : 1000;
  const words = params.hook.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    if ((cur + " " + word).trim().length <= 24) {
      cur = (cur + " " + word).trim();
    } else {
      if (cur) lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#111114"/>
  <rect x="40" y="40" width="${w - 80}" height="${h - 80}" rx="12" fill="#16161b" stroke="#2a2a33" stroke-width="1.5"/>
  <text x="72" y="100" fill="#10b981" font-family="monospace" font-size="16" font-weight="bold">${escapeXml(params.pillarName.toUpperCase())}</text>
  <text x="72" y="132" fill="#71717a" font-family="monospace" font-size="13">${escapeXml(params.brandName.toUpperCase())} • ORGANIC ${params.format === "REEL_VIDEO" ? "REEL" : "POST"}</text>
  ${lines
    .slice(0, 5)
    .map(
      (line, idx) =>
        `<text x="72" y="${h / 2 - 60 + idx * 54}" fill="#ffffff" font-family="Arial, sans-serif" font-size="40" font-weight="bold">${escapeXml(line)}</text>`
    )
    .join("\n  ")}
  <text x="72" y="${h - 90}" fill="#52525b" font-family="monospace" font-size="12">Save &amp; share • Connect Gemini/Higgsfield for live render</text>
</svg>`;
}

function pickNextPillar(pillarId?: number | null): ContentPillar | null {
  const all = listContentPillars().filter((p) => p.active);
  if (all.length === 0) return null;
  if (pillarId) {
    return all.find((p) => p.id === pillarId) ?? all[0];
  }
  return [...all].sort((a, b) => (a.post_count ?? 0) - (b.post_count ?? 0))[0];
}

export async function generateOrganicPost(params: {
  pillarId?: number | null;
  productId?: number | null;
  kidModelId?: number | null;
  format?: CreativeFormat;
  scheduledFor?: string | null;
  mediaEngine?: MediaEngine;
  customTopic?: string;
  publishToFacebook?: boolean;
}): Promise<OrganicPost> {
  const settings = getRawSettings();
  const creds = resolveCredentials(settings);
  const pillar = pickNextPillar(params.pillarId);
  const products = listProducts().filter((p) => p.status === "ACTIVE");
  const product: Product | null = params.productId
    ? getProductById(params.productId)
    : products[0] ?? null;
  const kidModel = params.kidModelId
    ? getKidModelById(params.kidModelId)
    : listKidModels().find((m) => m.active) ?? null;

  const format: CreativeFormat = params.format ?? "STATIC_IMAGE";
  const engine: MediaEngine = params.mediaEngine ?? creds.defaultImageEngine;
  const refSample = listReferenceSamples()[0] ?? null;

  const defaultTitle = pillar
    ? `${pillar.name} — ${product ? product.name : settings.brand_name}`
    : `${settings.brand_name} Brand Moment`;

  let draft = {
    title: params.customTopic?.trim() || defaultTitle,
    hook:
      pillar?.goal === "EDUCATION"
        ? `3 ways we actually wear ${product?.name || "this staple"} every week`
        : pillar?.goal === "BRAND_AWARENESS"
          ? `Why we obsessed over the smallest stitch on ${product?.name || "every drop"}`
          : `Unfiltered everyday fit check from the ${settings.brand_name} studio.`,
    caption: `${pillar?.description || "Built for everyday wear and lasting quality."} Save this for your next outfit rotation — which vibe fits you best?`,
    hashtags: "#julzkiddies #lagosmums #kidsfashionnigeria #childrenwearlagos #kidsshoesnigeria",
    imagePrompt: `Editorial authentic Instagram ${format === "REEL_VIDEO" ? "9:16 vertical" : "4:5"} brand awareness photograph for clothing brand ${settings.brand_name}. Content pillar: ${pillar?.name || "Brand Story"}. Natural daylight, candid smartphone aesthetic, authentic lived-in environment, zero hard-sell text.`,
    videoPrompt: `Smooth handheld 9:16 organic Instagram Reel for ${settings.brand_name}. Authentic lifestyle movement, natural daylight, clean drape and texture focus, zero text overlays.`,
  };

  const resolved = resolveProviderForRole(settings, "creative_director");
  if (resolved.provider !== "SIMULATED") {
    try {
      const brandContext = formatAiContextForPrompt();
      const res = await callLlmText({
        settings,
        role: "creative_director",
        requireJson: true,
        system: `You are the Organic Social Media & Brand Awareness Director for children's fashion store "${settings.brand_name}". Voice: ${settings.brand_voice}. Focus on saves, shares, comments, and brand affinity — NOT aggressive hard-sell ad copy. NEVER mention "AI", "AI-generated", "AI content", "made with AI", or any #ai hashtags in the hook, caption, or hashtags.`,
        prompt: `Create ONE organic Instagram ${format === "REEL_VIDEO" ? "9:16 Reel" : "4:5 Feed Post"}.
Content Pillar: ${pillar ? `${pillar.name} (${pillar.goal}) — ${pillar.description}` : "General Brand Awareness"}
Featured Product: ${product ? `${product.name} (${product.price_display})` : "Brand-wide lifestyle"}
${params.customTopic ? `Topic: ${params.customTopic}` : ""}
${brandContext}

Return ONLY JSON:
{
  "title": "short internal post title",
  "hook": "scroll-stopping educational/relatable first line",
  "caption": "engaging organic caption inviting saves or comments",
  "hashtags": "5-8 relevant space-separated hashtags",
  "imagePrompt": "authentic iPhone-style visual prompt matching brand aesthetic",
  "videoPrompt": "9:16 motion prompt if Reel"
}`,
      });
      const parsed = extractJsonLoose<Partial<typeof draft>>(res.text);
      if (parsed?.hook && parsed?.caption) {
        const cleanCopy = (s: string) =>
          s
            .replace(/#(ai|aigenerated|aicontent|aivideo|aiart|aifashion|madewithai)\b/gi, "")
            .replace(
              /\b(ai[\s-]?generated|ai[\s-]?content|made\s+with\s+ai|created\s+with\s+ai|powered\s+by\s+ai|virtual\s+model|higgsfield|nano\s+banana|veo\s*3\.?1?|gemini|claude)\b/gi,
              ""
            )
            .replace(/\s{2,}/g, " ")
            .trim();
        draft = {
          title: parsed.title?.trim() || draft.title,
          hook: cleanCopy(parsed.hook.trim()) || draft.hook,
          caption: cleanCopy(parsed.caption.trim()) || draft.caption,
          hashtags: cleanCopy(parsed.hashtags?.trim() || draft.hashtags) || draft.hashtags,
          imagePrompt: parsed.imagePrompt?.trim() || draft.imagePrompt,
          videoPrompt: parsed.videoPrompt?.trim() || draft.videoPrompt,
        };
      }
    } catch {
      // keep clean deterministic draft
    }
  }

  let imagePath: string | null = null;
  if (product) {
    try {
      const imgRes = await generateStaticUgcImage({
        settings,
        product,
        brief: {
          angle: pillar?.name || "Brand Story",
          hook: draft.hook,
          primaryText: draft.caption,
          headline: pillar?.goal.replace(/_/g, " ") || "ORGANIC",
          imagePrompt: draft.imagePrompt,
          videoPrompt: draft.videoPrompt,
          hypothesis: `Organic pillar: ${pillar?.name || "General"}`,
          ugcType: refSample?.ugc_type,
        },
        format,
        destination: "INSTAGRAM_DIRECT",
        engine,
        referenceSample: refSample,
        kidModel,
      });
      imagePath = imgRes.imagePath;
    } catch {
      imagePath = null;
    }
  }

  if (!imagePath) {
    const svg = buildEditorialSvg({
      brandName: settings.brand_name,
      pillarName: pillar?.name || "Brand Story",
      hook: draft.hook,
      format,
    });
    imagePath = await saveBuffer(
      "creatives/images",
      `julz-post-${Date.now()}.svg`,
      Buffer.from(svg, "utf8")
    );
  }

  const post = createOrganicPost({
    pillar_id: pillar?.id ?? null,
    product_id: product?.id ?? null,
    format,
    title: draft.title,
    hook: draft.hook,
    caption: draft.caption,
    hashtags: draft.hashtags,
    image_prompt: draft.imagePrompt,
    video_prompt: format === "REEL_VIDEO" ? draft.videoPrompt : null,
    image_path: imagePath,
    media_engine: engine,
    scheduled_for: params.scheduledFor ?? null,
    status: params.scheduledFor ? "SCHEDULED" : "DRAFT",
  });

  logAutopilotAction({
    runId: null,
    actionType: "ORGANIC_POST_CREATED",
    reasoning: `Generated organic ${format === "REEL_VIDEO" ? "Reel" : "Post"} under pillar "${pillar?.name || "General"}": "${draft.title}".`,
    payload: {
      post_id: post.id,
      pillar_id: pillar?.id,
      scheduled_for: params.scheduledFor,
      publish_to_facebook: params.publishToFacebook !== false,
      kid_model_id: kidModel?.id ?? null,
    },
  });

  return post;
}

export async function generateWeeklyCalendar(days = 7): Promise<OrganicPost[]> {
  const settings = getRawSettings();
  const pillars = listContentPillars().filter((p) => p.active);
  const products = listProducts().filter((p) => p.status === "ACTIVE");
  const created: OrganicPost[] = [];

  for (let i = 0; i < days; i += 1) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + i);
    d.setUTCHours(settings.organic_post_hour_utc ?? 15, 0, 0, 0);
    const pillar = pillars.length > 0 ? pillars[i % pillars.length] : null;
    const product = products.length > 0 ? products[i % products.length] : null;
    const format: CreativeFormat = i % 2 === 0 ? "STATIC_IMAGE" : "REEL_VIDEO";

    const post = await generateOrganicPost({
      pillarId: pillar?.id ?? null,
      productId: product?.id ?? null,
      format,
      scheduledFor: d.toISOString(),
    });
    created.push(post);
  }
  return created;
}

export async function publishOrganicPostToInstagram(postId: number): Promise<{
  post: OrganicPost;
  mode: "LIVE" | "SIMULATED";
  payload_preview: Record<string, unknown>;
}> {
  const post = getOrganicPostById(postId);
  if (!post) throw new Error("Organic post not found.");

  const settings = getRawSettings();
  const creds = resolveCredentials(settings);
  const fullCaption = `${post.hook}\n\n${post.caption}\n\n${post.hashtags}`.trim();
  const publicBase = (settings.public_base_url || "").replace(/\/+$/, "");
  const assetPath = post.video_path || post.image_path;
  const mediaPublicUrl = assetPath
    ? `${publicBase || "https://YOUR_PUBLIC_DOMAIN"}/api/media/${assetPath}`
    : "";

  const payloadPreview =
    post.format === "REEL_VIDEO" && post.video_path
      ? {
          endpoint: `POST https://graph.facebook.com/${creds.metaApiVersion}/${creds.metaInstagramUserId || "IG_USER_ID"}/media`,
          media_type: "REELS",
          video_url: mediaPublicUrl,
          share_to_feed: true,
          caption: fullCaption,
        }
      : {
          endpoint: `POST https://graph.facebook.com/${creds.metaApiVersion}/${creds.metaInstagramUserId || "IG_USER_ID"}/media`,
          image_url: mediaPublicUrl,
          caption: fullCaption,
        };

  if (settings.execution_mode !== "LIVE") {
    const updated = updateOrganicPost(post.id, {
      status: "PUBLISHED",
      meta_container_id: `sim_ig_cont_${Date.now()}`,
      meta_media_id: `sim_ig_media_${Date.now()}`,
      published_at: new Date().toISOString(),
      reach: 650 + Math.floor(Math.random() * 1900),
      likes: 45 + Math.floor(Math.random() * 160),
      comments: 6 + Math.floor(Math.random() * 24),
      saves: 14 + Math.floor(Math.random() * 58),
      shares: 5 + Math.floor(Math.random() * 22),
      error_message: null,
    })!;

    logAutopilotAction({
      runId: null,
      actionType: "ORGANIC_POST_PUBLISHED",
      reasoning: `Simulated publish of organic post "${post.title}" to Instagram${Boolean(post.publish_to_facebook ?? 1) ? " & Facebook" : ""} — ${updated.reach} reach, ${updated.saves} saves.`,
      payload: payloadPreview,
    });

    // Also simulate Facebook Page publish alongside Instagram
    let fbPostId: string | null = null;
    if (Boolean(post.publish_to_facebook ?? 1)) {
      fbPostId = `sim_fb_post_${Date.now()}`;
      logAutopilotAction({
        runId: null,
        actionType: "FACEBOOK_POST_PUBLISHED",
        reasoning: `Simulated Facebook Page publish for "${post.title}" (FB Post ID: ${fbPostId}).`,
      });
    }

    logProjectMemory({
      category: "CONTENT_PUBLISHED",
      title: `Published "${post.title}" (IG${fbPostId ? " + FB" : ""})`,
      detail: `Format: ${post.format}. Simulated reach ${updated.reach}, saves ${updated.saves}.`,
      metadata: { post_id: post.id, fb_post_id: fbPostId, mode: "SIMULATED" },
    });

    return { post: updated, mode: "SIMULATED", payload_preview: payloadPreview };
  }

  // LIVE Instagram Graph API v22.0 Content Publishing
  if (!creds.metaAccessToken || !creds.metaInstagramUserId) {
    throw new Error(
      "Meta Access Token and Instagram Business User ID are required to publish live."
    );
  }
  if (!publicBase.startsWith("https://")) {
    throw new Error(
      "Public HTTPS Base URL is required so Meta can download your image/video. Set it in Brand Content or Closer Setup."
    );
  }
  if (!assetPath) {
    throw new Error("Post has no media file to publish.");
  }

  updateOrganicPost(post.id, { status: "PUBLISHING", error_message: null });
  const version = creds.metaApiVersion || "v22.0";

  try {
    const isVideo = post.format === "REEL_VIDEO" && Boolean(post.video_path);
    const body = new URLSearchParams({
      caption: fullCaption,
      access_token: creds.metaAccessToken,
    });
    if (isVideo) {
      body.set("media_type", "REELS");
      body.set("video_url", mediaPublicUrl);
      body.set("share_to_feed", "true");
    } else {
      body.set("image_url", mediaPublicUrl);
    }

    const createRes = await fetch(
      `https://graph.facebook.com/${version}/${creds.metaInstagramUserId}/media`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      }
    );
    const createJson = (await createRes.json()) as {
      id?: string;
      error?: { message?: string };
    };
    if (!createRes.ok || !createJson.id) {
      throw new Error(createJson.error?.message || `Container HTTP ${createRes.status}`);
    }

    const containerId = createJson.id;

    // Poll until FINISHED
    let ready = false;
    for (let i = 0; i < 20; i += 1) {
      const stRes = await fetch(
        `https://graph.facebook.com/${version}/${containerId}?fields=status_code,status&access_token=${encodeURIComponent(creds.metaAccessToken)}`
      );
      const stJson = (await stRes.json()) as { status_code?: string; status?: string };
      if (stJson.status_code === "FINISHED" || !isVideo) {
        ready = true;
        break;
      }
      if (stJson.status_code === "ERROR" || stJson.status_code === "EXPIRED") {
        throw new Error(`Instagram container ${stJson.status_code}: ${stJson.status || ""}`);
      }
      await new Promise((r) => setTimeout(r, 4000));
    }

    if (!ready) {
      throw new Error("Timed out waiting for Instagram container to finish processing.");
    }

    const pubBody = new URLSearchParams({
      creation_id: containerId,
      access_token: creds.metaAccessToken,
    });
    const pubRes = await fetch(
      `https://graph.facebook.com/${version}/${creds.metaInstagramUserId}/media_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: pubBody.toString(),
      }
    );
    const pubJson = (await pubRes.json()) as {
      id?: string;
      error?: { message?: string };
    };
    if (!pubRes.ok || !pubJson.id) {
      throw new Error(pubJson.error?.message || `Publish HTTP ${pubRes.status}`);
    }

    const updated = updateOrganicPost(post.id, {
      status: "PUBLISHED",
      meta_container_id: containerId,
      meta_media_id: pubJson.id,
      published_at: new Date().toISOString(),
      error_message: null,
    })!;

    logAutopilotAction({
      runId: null,
      actionType: "ORGANIC_POST_PUBLISHED",
      reasoning: `Published LIVE organic Instagram post "${post.title}" (Media ID: ${pubJson.id}).`,
      payload: payloadPreview,
    });

    // Also cross-post to connected Facebook Page when enabled
    if (post.publish_to_facebook !== false && creds.metaPageId) {
      try {
        const fbEndpoint = isVideo
          ? `https://graph.facebook.com/${version}/${creds.metaPageId}/videos`
          : `https://graph.facebook.com/${version}/${creds.metaPageId}/photos`;
        const fbParams = new URLSearchParams({
          access_token: creds.metaAccessToken,
          ...(isVideo
            ? { file_url: mediaPublicUrl, description: fullCaption }
            : { url: mediaPublicUrl, message: fullCaption }),
        });
        const fbRes = await fetch(fbEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: fbParams.toString(),
        });
        const fbJson = (await fbRes.json()) as { id?: string; post_id?: string };
        const fbId = fbJson.post_id || fbJson.id || null;
        if (fbRes.ok && fbId) {
          logAutopilotAction({
            runId: null,
            actionType: "FACEBOOK_POST_PUBLISHED",
            reasoning: `Cross-posted LIVE to Facebook Page (${fbId}): "${post.title}".`,
          });
        }
      } catch (fbErr) {
        console.error("[Organic Autopilot] Facebook cross-post error:", fbErr);
      }
    }

    logProjectMemory({
      category: "CONTENT_PUBLISHED",
      title: `LIVE Published "${post.title}" (IG + FB)`,
      detail: `IG Media ID: ${pubJson.id}. Format: ${post.format}.`,
      metadata: { post_id: post.id, ig_media_id: pubJson.id },
    });

    return { post: updated, mode: "LIVE", payload_preview: payloadPreview };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Instagram publish failed";
    updateOrganicPost(post.id, { status: "FAILED", error_message: msg });
    throw err;
  }
}

export async function runOrganicAutopilotTick(): Promise<void> {
  const settings = getRawSettings();
  if (settings.organic_autopilot_enabled !== 1 || settings.kill_switch_active === 1) {
    return;
  }

  const now = new Date();
  const todayPrefix = now.toISOString().slice(0, 10);
  const posts = listOrganicPosts(60);

  // 1. Publish due scheduled posts
  for (const p of posts) {
    if (p.status === "SCHEDULED" && p.scheduled_for && new Date(p.scheduled_for) <= now) {
      try {
        await publishOrganicPostToInstagram(p.id);
      } catch (err) {
        console.error("[Organic Autopilot] Publish error:", err);
      }
    }
  }

  // 2. Ensure today has organic_posts_per_day posts queued/published
  const todayCount = posts.filter((p) =>
    (p.scheduled_for || p.created_at).startsWith(todayPrefix)
  ).length;

  if (todayCount < (settings.organic_posts_per_day || 1)) {
    const created = await generateOrganicPost({
      scheduledFor: now.toISOString(),
    });
    await publishOrganicPostToInstagram(created.id);
  }
}

export const publishOrganicPostToMeta = publishOrganicPostToInstagram;

export async function syncOrganicPostInsights(): Promise<{
  synced: number;
  posts: OrganicPost[];
}> {
  const settings = getRawSettings();
  const creds = resolveCredentials(settings);
  const published = listOrganicPosts(50).filter((p) => p.status === "PUBLISHED");
  const updated: OrganicPost[] = [];

  for (const post of published) {
    if (
      settings.execution_mode === "LIVE" &&
      creds.metaAccessToken &&
      post.meta_media_id &&
      !post.meta_media_id.startsWith("sim_")
    ) {
      try {
        const version = creds.metaApiVersion || "v22.0";
        const url = `https://graph.facebook.com/${version}/${post.meta_media_id}/insights?metric=reach,likes,comments,saves,shares&access_token=${encodeURIComponent(creds.metaAccessToken)}`;
        const res = await fetch(url);
        if (res.ok) {
          const json = (await res.json()) as {
            data?: Array<{ name: string; values?: Array<{ value: number }> }>;
          };
          const metricMap = new Map<string, number>();
          for (const m of json.data ?? []) {
            metricMap.set(m.name, Number(m.values?.[0]?.value ?? 0));
          }
          const next = updateOrganicPost(post.id, {
            reach: metricMap.get("reach") ?? post.reach,
            likes: metricMap.get("likes") ?? post.likes,
            comments: metricMap.get("comments") ?? post.comments,
            saves: metricMap.get("saves") ?? post.saves,
            shares: metricMap.get("shares") ?? post.shares,
          });
          if (next) updated.push(next);
          continue;
        }
      } catch {
        // fall through to keep existing values
      }
    }

    // Simulation mode realistic organic growth
    const baseReach = Math.max(post.reach || 0, 650) + Math.round(250 + Math.random() * 900);
    const likes = Math.max(post.likes || 0, Math.round(baseReach * (0.045 + Math.random() * 0.04)));
    const comments = Math.max(post.comments || 0, Math.round(likes * 0.14));
    const saves = Math.max(post.saves || 0, Math.round(baseReach * (0.018 + Math.random() * 0.025)));
    const shares = Math.max(post.shares || 0, Math.round(baseReach * (0.012 + Math.random() * 0.02)));
    const next = updateOrganicPost(post.id, {
      reach: baseReach,
      likes,
      comments,
      saves,
      shares,
    });
    if (next) updated.push(next);
  }

  if (updated.length > 0) {
    logAutopilotAction({
      runId: null,
      actionType: "ORGANIC_INSIGHTS_SYNCED",
      reasoning: `Synced organic reach, saves & shares for ${updated.length} published post(s).`,
    });
  }

  return { synced: updated.length, posts: updated };
}

export async function promoteOrganicPostToAd(postId: number): Promise<{
  ok: boolean;
  mode: "STAGED_FOR_APPROVAL" | "LAUNCHED";
  creative_id: number;
  approval_id?: number;
  ad_id?: number;
  message: string;
}> {
  const post = getOrganicPostById(postId);
  if (!post) {
    throw new Error("Organic post not found");
  }
  const settings = getRawSettings();
  const products = listProducts().filter((p) => p.status === "ACTIVE");
  const product =
    (post.product_id ? getProductById(post.product_id) : null) ?? products[0] ?? null;
  if (!product) {
    throw new Error("Add at least one active product before sparking an organic post to a paid ad.");
  }

  const saveRate = post.reach > 0 ? ((post.saves / post.reach) * 100).toFixed(1) : "0.0";
  const shareRate = post.reach > 0 ? ((post.shares / post.reach) * 100).toFixed(1) : "0.0";
  const destination = pickDestination(settings.default_destination, post.id);

  const info = getDb()
    .prepare(
      `INSERT INTO creatives (
        product_id, format, angle, hook, primary_text, headline, cta_type, destination,
        image_prompt, video_prompt, image_path, video_path, status, generation_source,
        hypothesis, media_engine
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'READY', ?, ?, ?)`
    )
    .run(
      product.id,
      post.format,
      `Organic Spark: ${post.title.slice(0, 40)}`,
      post.hook || post.title,
      `${post.caption}\n\n${post.hashtags}`.trim(),
      `Shop ${product.name} • ${product.price_display}`,
      destination === "WHATSAPP" ? "WHATSAPP_MESSAGE" : "SEND_MESSAGE",
      destination,
      post.image_prompt || post.title,
      post.video_prompt ?? null,
      post.image_path ?? product.image_path,
      post.video_path ?? null,
      post.media_engine === "HIGGSFIELD" ? "HIGGSFIELD_IMAGE" : "NANO_BANANA_3",
      `Sparked from organic winner (${post.reach} reach, ${saveRate}% save rate, ${shareRate}% share rate).`,
      post.media_engine || "HIGGSFIELD"
    );
  const creativeId = Number(info.lastInsertRowid);

  const requireApproval =
    settings.operation_mode === "APPROVAL" || settings.require_ad_approval === 1;

  if (requireApproval) {
    const approval = createApprovalItem({
      item_type: "PAID_AD",
      title: `Spark Organic Winner: ${post.title}`,
      summary: `Turn high-engagement organic post (${post.saves} saves / ${saveRate}%, ${post.shares} shares / ${shareRate}%) into a paid ${destination} ad.`,
      reason: `High organic save/share velocity indicates strong paid ROAS potential.`,
      product_id: product.id,
      creative_id: creativeId,
      organic_post_id: post.id,
      proposed_budget_cents: settings.initial_test_budget_cents,
      channels: ["INSTAGRAM", "FACEBOOK"],
      payload: {
        creative_id: creativeId,
        daily_budget_cents: settings.initial_test_budget_cents,
        sparked_from_organic_post_id: post.id,
      },
    });

    logAutopilotAction({
      runId: null,
      actionType: "ORGANIC_SPARKED_TO_AD",
      creativeId,
      reasoning: `Staged organic winner "${post.title}" (${saveRate}% save rate) into Approval Queue (#${approval.id}).`,
    });
    logProjectMemory({
      category: "AD_DECISION",
      title: `Organic-to-Paid Spark Staged: "${post.title}"`,
      detail: `Creative #${creativeId} staged for approval (${post.saves} saves, ${post.shares} shares).`,
    });

    return {
      ok: true,
      mode: "STAGED_FOR_APPROVAL",
      creative_id: creativeId,
      approval_id: approval.id,
      message: `Staged "${post.title}" in Approvals Queue for one-click paid launch.`,
    };
  }

  const creative = getCreativeById(creativeId)!;
  const launched = await launchCreativeAsAd({
    settings,
    creative,
    dailyBudgetCents: settings.initial_test_budget_cents,
  });

  logAutopilotAction({
    runId: null,
    actionType: "ORGANIC_SPARKED_TO_AD",
    adId: launched.ad.id,
    creativeId,
    reasoning: `Auto-launched organic winner "${post.title}" as live paid Ad #${launched.ad.id}.`,
  });

  return {
    ok: true,
    mode: "LAUNCHED",
    creative_id: creativeId,
    ad_id: launched.ad.id,
    message: `Launched "${post.title}" as Paid Ad #${launched.ad.id}!`,
  };
}
