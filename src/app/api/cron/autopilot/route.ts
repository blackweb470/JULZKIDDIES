import { NextRequest, NextResponse } from "next/server";
import { runAutopilotCycle } from "@/lib/autopilot";
import { getRawSettings } from "@/lib/db";
import {
  refreshSocialPostsForTrends,
  runOrganicAutopilotTick,
  syncOrganicPostInsights,
} from "@/lib/organic";
import { syncAllToSupabase } from "@/lib/supabase";
import { hydrateCoreFromSupabase } from "@/lib/supabase-products";
import { pollGeneratingCreatives } from "@/lib/video-poller";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * 24/7 Hands-Off Autopilot Cron Endpoint (triggered automatically by Vercel Cron
 * or any external scheduler even when you are logged out / browser closed).
 */
export async function GET(req: NextRequest) {
  const secret =
    process.env.CRON_SECRET?.trim() || process.env.AUTOPILOT_CRON_SECRET?.trim();
  if (secret) {
    const auth = req.headers.get("authorization") || "";
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized cron request" }, { status: 401 });
    }
  }

  await hydrateCoreFromSupabase(true);
  const settings = getRawSettings();
  const report: Record<string, unknown> = {
    ran_at: new Date().toISOString(),
    autopilot_enabled: settings.autopilot_enabled === 1,
    organic_autopilot_enabled: settings.organic_autopilot_enabled === 1,
  };

  try {
    // 0. Collect any async Higgsfield / Meta Muse videos that finished rendering
    report.video_poll = await pollGeneratingCreatives();
    // 1. Refresh queued social posts for today's Nigeria time, month, season & trends
    const trendRefresh = await refreshSocialPostsForTrends({
      maxEdits: 3,
      generateTrendVideoAd: false,
    });
    report.trend_refresh = {
      month: trendRefresh.context.monthName,
      season: trendRefresh.context.nigeriaSeason,
      edited_count: trendRefresh.edited_count,
    };

    // 2. Run Organic Daily Posting + Sync IG reach/saves/shares if enabled
    if (settings.organic_autopilot_enabled === 1) {
      await runOrganicAutopilotTick();
      const igSync = await syncOrganicPostInsights();
      report.organic_sync = igSync;
    }

    // 3. Run Full Autonomous Ads Autopilot (3-way Website + IG DM + WhatsApp) if enabled
    if (settings.autopilot_enabled === 1) {
      const run = await runAutopilotCycle("SCHEDULED");
      report.autopilot_run = {
        id: run.id,
        status: run.status,
        summary: run.summary,
      };
    }

    // 4. Sync updated data to Supabase Postgres
    try {
      await syncAllToSupabase();
      report.supabase_synced = true;
    } catch {
      report.supabase_synced = false;
    }

    return NextResponse.json({ ok: true, report }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Cron autopilot cycle failed",
        report,
      },
      { status: 500 }
    );
  }
}
