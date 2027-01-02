import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getRawSettings,
  listAdsWithDetails,
  listApprovalQueue,
  listCreatives,
  listMetaHistoricalAds,
  listProducts,
  listStoreOrders,
  resolveCredentials,
  normalizeAdAccountId,
} from "@/lib/db";
import { callLlmText } from "@/lib/llm";
import { syncInsightsForActiveAds } from "@/lib/meta";
import { hydrateCoreFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ChatSchema = z.object({
  message: z.string().min(1).max(1000),
});

export async function POST(req: NextRequest) {
  try {
    const body = ChatSchema.safeParse(await req.json().catch(() => ({})));
    if (!body.success) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }

    await hydrateCoreFromSupabase(true);
    const settings = getRawSettings();
    const creds = resolveCredentials(settings);

    // Sync live insights for active ads if in LIVE mode (read-only — never creates ads or videos)
    try {
      await syncInsightsForActiveAds(settings);
    } catch {
      // non-fatal
    }

    // Also pull live Meta Ads Manager status for the most recent ads directly
    let liveMetaAds: Array<{
      id: string;
      name: string;
      status: string;
      effective_status: string;
      created_time?: string;
    }> = [];
    const actId = normalizeAdAccountId(creds.metaAdAccountId);
    if (creds.metaAccessToken && actId) {
      try {
        const res = await fetch(
          `https://graph.facebook.com/${creds.metaApiVersion || "v22.0"}/act_${actId}/ads?fields=id,name,status,effective_status,created_time&limit=8&access_token=${encodeURIComponent(creds.metaAccessToken)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const json = (await res.json()) as { data?: typeof liveMetaAds };
          liveMetaAds = json.data ?? [];
        }
      } catch {
        // non-fatal
      }
    }

    const ads = listAdsWithDetails();
    const creatives = listCreatives().slice(0, 10);
    const products = listProducts();
    const orders = listStoreOrders(20);
    const approvals = listApprovalQueue("PENDING");
    const historical = listMetaHistoricalAds(10);

    const contextSnapshot = {
      execution_mode: settings.execution_mode,
      default_destination: settings.default_destination,
      daily_budget_ngn: Math.round(settings.initial_test_budget_cents / 100),
      active_products_count: products.filter((p) => p.status === "ACTIVE").length,
      pending_approvals_count: approvals.length,
      store_orders_count: orders.length,
      live_meta_ads: liveMetaAds,
      tracked_ads: ads.slice(0, 10).map((a) => ({
        id: a.id,
        name: a.name,
        status: a.status,
        mode: a.mode,
        destination: a.destination,
        daily_budget_ngn: Math.round(a.daily_budget_cents / 100),
        meta_ad_id: a.meta_ad_id,
        spend_ngn: a.latest_insight ? Math.round(a.latest_insight.spend_cents / 100) : 0,
        impressions: a.latest_insight?.impressions ?? 0,
        clicks: a.latest_insight?.clicks ?? 0,
        ctr: a.latest_insight?.ctr ?? 0,
        chats: a.latest_insight?.conversations_started ?? 0,
      })),
      recent_creatives: creatives.map((c) => ({
        id: c.id,
        product_id: c.product_id,
        format: c.format,
        status: c.status,
        angle: c.angle,
      })),
      top_historical_manual_ads: historical.slice(0, 5).map((h) => ({
        name: h.name,
        spend_ngn: Math.round(h.spend_cents / 100),
        ctr: Number(h.ctr.toFixed(2)),
        chats: h.conversations_started,
      })),
    };

    try {
      const llm = await callLlmText({
        settings,
        role: "commander",
        system: `You are Julz AI, a calm, clear, helpful marketing assistant for Julz Kiddies Store (Lagos children's clothing & baby boutique, www.julzkiddies.com).
Answer the owner's question directly and concisely in plain English using ONLY the real live data provided below.
Use Naira (₦) for all money amounts. Never invent metrics. Do not claim you created or launched anything — this is a read-only status check.`,
        prompt: `Owner's question: ${body.data.message}

LIVE STORE & META ADS DATA:
${JSON.stringify(contextSnapshot, null, 2)}`,
      });

      return NextResponse.json({
        ok: true,
        reply: llm.text.trim(),
        provider: llm.provider,
        model: llm.model,
      });
    } catch {
      const activeLive = liveMetaAds.filter((a) => a.status === "ACTIVE");
      const summary = [
        `Mode: ${settings.execution_mode} · ${products.length} products · ${orders.length} store orders · ${approvals.length} pending approvals.`,
        activeLive.length > 0
          ? `Live Meta Ads (${activeLive.length}): ` +
            activeLive
              .slice(0, 3)
              .map((a) => `${a.name} (${a.effective_status})`)
              .join(" | ")
          : "No active ads found in Meta Ads Manager right now.",
      ].join("\n\n");
      return NextResponse.json({
        ok: true,
        reply: summary,
        provider: "LIVE_DATA",
        model: "direct-summary",
      });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not check status." },
      { status: 500 }
    );
  }
}
