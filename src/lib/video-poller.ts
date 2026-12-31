import {
  createApprovalItem,
  getCreativeById,
  getDb,
  getProductById,
  getRawSettings,
  logAutopilotAction,
  logProjectMemory,
} from "./db";
import { checkUgcVideoReelJob } from "./media-providers";
import { launchCreativeAsAd } from "./meta";
import {
  hydrateCoreFromSupabase,
  upsertAdInSupabase,
  upsertApprovalItemInSupabase,
  upsertCampaignInSupabase,
  upsertCreativeInSupabase,
} from "./supabase-products";
import type { Creative } from "./types";

interface PendingLaunchConfig {
  dailyBudgetCents: number;
  runId?: number | null;
  mustApprove: boolean;
  productName?: string;
  destination?: string;
  format?: string;
}

export interface PollReport {
  checked: number;
  pending: number;
  completed: number;
  failed: number;
  items: Array<{
    creative_id: number;
    state: "PENDING" | "COMPLETED" | "FAILED";
    video_path?: string | null;
    action?: string;
    error?: string;
  }>;
}

/**
 * Checks all in-flight GENERATING creatives against Higgsfield / Meta Muse
 * in a fast single-shot pass (~500ms per job). Downloads completed MP4s to
 * Supabase Storage and automatically stages/launches any queued ad.
 */
export async function pollGeneratingCreatives(): Promise<PollReport> {
  await hydrateCoreFromSupabase(true);
  const db = getDb();
  const settings = getRawSettings();

  const generating = db
    .prepare(
      `SELECT * FROM creatives
       WHERE status = 'GENERATING'
         AND external_status_url IS NOT NULL
       ORDER BY id DESC
       LIMIT 20`
    )
    .all() as unknown as Creative[];

  const report: PollReport = {
    checked: generating.length,
    pending: 0,
    completed: 0,
    failed: 0,
    items: [],
  };

  for (const row of generating) {
    if (!row.external_status_url) continue;

    try {
      const res = await checkUgcVideoReelJob({
        settings,
        productId: row.product_id,
        jobId: row.external_job_id || String(row.id),
        statusUrl: row.external_status_url,
        provider: row.external_provider || "HIGGSFIELD_VIDEO",
      });

      if (res.state === "PENDING") {
        report.pending += 1;
        report.items.push({
          creative_id: row.id,
          state: "PENDING",
        });
        continue;
      }

      if (res.state === "FAILED") {
        db.prepare(
          "UPDATE creatives SET status = 'FAILED', error_message = ?, pending_launch_json = NULL WHERE id = ?"
        ).run(res.error, row.id);
        const updated = getCreativeById(row.id);
        if (updated) {
          await upsertCreativeInSupabase(updated as unknown as Record<string, unknown>);
        }
        report.failed += 1;
        report.items.push({
          creative_id: row.id,
          state: "FAILED",
          error: res.error,
        });
        continue;
      }

      // COMPLETED: save MP4 path & mark READY
      db.prepare(
        `UPDATE creatives
         SET video_path = ?,
             status = 'READY',
             generation_source = ?,
             error_message = NULL,
             pending_launch_json = NULL
         WHERE id = ?`
      ).run(res.videoPath, res.source, row.id);

      const readyCreative = getCreativeById(row.id)!;
      await upsertCreativeInSupabase(readyCreative as unknown as Record<string, unknown>);

      let actionTaken = "Video saved & ready";
      if (row.pending_launch_json) {
        try {
          const cfg = JSON.parse(row.pending_launch_json) as PendingLaunchConfig;
          const product = getProductById(readyCreative.product_id);
          const prodName = cfg.productName || product?.name || `Product #${readyCreative.product_id}`;

          if (cfg.mustApprove) {
            const staged = createApprovalItem({
              item_type: "PAID_AD",
              title: `Paid Reel Ad: ${prodName} — ${readyCreative.angle}`,
              summary: readyCreative.hook,
              reason: `Async Higgsfield video finished rendering and is ready for approval. Critic QA: ${readyCreative.critic_score ?? "—"}/100.`,
              product_id: readyCreative.product_id,
              creative_id: readyCreative.id,
              proposed_budget_cents: cfg.dailyBudgetCents,
              channels: ["INSTAGRAM", "FACEBOOK"],
              payload: {
                destination: readyCreative.destination,
                format: readyCreative.format,
                budget_cents: cfg.dailyBudgetCents,
              },
            });
            await upsertApprovalItemInSupabase(staged as unknown as Record<string, unknown>);
            logAutopilotAction({
              runId: cfg.runId ?? null,
              actionType: "APPROVAL_STAGED",
              creativeId: readyCreative.id,
              reasoning: `Async Reel #${readyCreative.id} finished rendering and was staged for Approval (#${staged.id}).`,
            });
            actionTaken = `Staged for Approval (#${staged.id})`;
          } else {
            const launched = await launchCreativeAsAd({
              settings,
              creative: readyCreative,
              dailyBudgetCents: cfg.dailyBudgetCents,
              runId: cfg.runId ?? undefined,
            });
            const launchedCampaign = db
              .prepare("SELECT * FROM campaigns WHERE id = ?")
              .get(launched.ad.campaign_id) as Record<string, unknown> | undefined;
            await Promise.all([
              launchedCampaign ? upsertCampaignInSupabase(launchedCampaign) : Promise.resolve(),
              upsertAdInSupabase(launched.ad as unknown as Record<string, unknown>),
            ]);
            logProjectMemory({
              category: "AD_DECISION",
              title: `Auto-Launched Async Reel Ad: ${prodName}`,
              detail: `Reel #${readyCreative.id} finished rendering and auto-launched (${launched.ad.name}).`,
            });
            actionTaken = `Auto-launched ad #${launched.ad.id}`;
          }
        } catch (launchErr) {
          actionTaken = `Video ready (auto-launch note: ${launchErr instanceof Error ? launchErr.message : String(launchErr)})`;
        }
      }

      report.completed += 1;
      report.items.push({
        creative_id: row.id,
        state: "COMPLETED",
        video_path: res.videoPath,
        action: actionTaken,
      });
    } catch (err) {
      report.pending += 1;
      report.items.push({
        creative_id: row.id,
        state: "PENDING",
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return report;
}
