import { NextResponse } from "next/server";
import {
  countPendingApprovals,
  getDealStats,
  getLatestDossier,
  getPerformanceSeries,
  getRawSettings,
  getSalesTotals,
  listAdsWithDetails,
  listAgentTraces,
  listAutopilotRunsWithActions,
  listBrandKnowledge,
  listCreatives,
  listMetaHistoricalAds,
  listPlaybookRules,
  listProducts,
  listRecentActions,
  listReferenceSamples,
  sanitizeSettingsForClient,
} from "@/lib/db";
import { getCurrentSpendState } from "@/lib/guardrails";
import { computeGrowthAnalytics } from "@/lib/growth-intelligence";
import { hydrateCoreFromSupabase } from "@/lib/supabase-products";
import type { DashboardPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  await hydrateCoreFromSupabase();
  const rawSettings = getRawSettings();
  const settings = sanitizeSettingsForClient(rawSettings);
  const spend = getCurrentSpendState(rawSettings);
  const ads = listAdsWithDetails();
  const products = listProducts();
  const creatives = listCreatives();
  const runs = listAutopilotRunsWithActions(1);
  const recentActions = listRecentActions(15);
  const latestDossier = getLatestDossier();
  const recentTraces = listAgentTraces(16);
  const playbookRules = listPlaybookRules(8);
  const charts = getPerformanceSeries(ads);
  const refSamples = listReferenceSamples();
  const salesTotals = getSalesTotals();
  const knowledge = listBrandKnowledge();
  const historical = listMetaHistoricalAds(100);
  const dealStats = getDealStats();

  let totalSpend = 0;
  let totalConversations = 0;
  let totalImpressions = 0;
  let totalClicks = 0;

  for (const ad of ads) {
    if (!ad.latest_insight) continue;
    totalSpend += ad.latest_insight.spend_cents;
    totalConversations += ad.latest_insight.conversations_started;
    totalImpressions += ad.latest_insight.impressions;
    totalClicks += ad.latest_insight.clicks;
  }

  const avgCtr =
    totalImpressions > 0
      ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
      : 0;
  const avgCpa =
    totalConversations > 0 ? Math.round(totalSpend / totalConversations) : null;
  const blendedRoas =
    totalSpend > 0 && salesTotals.total_revenue_cents > 0
      ? Number((salesTotals.total_revenue_cents / totalSpend).toFixed(2))
      : null;

  const growth = computeGrowthAnalytics();
  const hookRates = ads
    .map((a) => a.latest_insight?.hook_rate_pct ?? 0)
    .filter((v) => v > 0);
  const holdRates = ads
    .map((a) => a.latest_insight?.hold_rate_pct ?? 0)
    .filter((v) => v > 0);
  const avgHookRate =
    hookRates.length > 0
      ? Number((hookRates.reduce((s, v) => s + v, 0) / hookRates.length).toFixed(1))
      : 0;
  const avgHoldRate =
    holdRates.length > 0
      ? Number((holdRates.reduce((s, v) => s + v, 0) / holdRates.length).toFixed(1))
      : 0;

  const payload: DashboardPayload = {
    settings,
    spend,
    kpis: {
      total_spend_cents: totalSpend,
      total_revenue_cents: salesTotals.total_revenue_cents,
      total_orders: salesTotals.total_orders,
      blended_roas: blendedRoas,
      total_conversations: totalConversations,
      avg_cpa_cents: avgCpa,
      avg_ctr_pct: avgCtr,
      active_ads: ads.filter((a) => a.status === "ACTIVE").length,
      total_products: products.length,
      total_creatives: creatives.length,
      generating_creatives: creatives.filter((c) => c.status === "GENERATING").length,
      killed_ads: ads.filter((a) => a.status === "KILLED").length,
      reference_samples: refSamples.length,
      historical_ads_count: historical.length,
      knowledge_count: knowledge.length,
      open_deals: dealStats.open_deals,
      pending_receipts: dealStats.receipt_review,
      pending_approvals: countPendingApprovals(),
      net_profit_cents: growth.unit_economics.net_profit_cents,
      blended_mer: growth.unit_economics.blended_mer,
      avg_hook_rate_pct: avgHookRate,
      avg_hold_rate_pct: avgHoldRate,
      open_abandoned_carts: growth.abandoned_carts.open_count,
    },
    ads,
    latest_run: runs[0] ?? null,
    recent_actions: recentActions,
    latest_dossier: latestDossier,
    recent_traces: recentTraces,
    playbook_rules: playbookRules,
    charts,
  };

  return NextResponse.json(payload);
}
