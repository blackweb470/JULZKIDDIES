import { getDb, getRawSettings } from "./db";
import { runAutopilotCycle } from "./autopilot";
import { runOrganicAutopilotTick } from "./organic";

declare global {
  var __starexSchedulerTimer: NodeJS.Timeout | undefined;
}

export function startAutopilotScheduler() {
  if (globalThis.__starexSchedulerTimer) return;

  globalThis.__starexSchedulerTimer = setInterval(async () => {
    try {
      const settings = getRawSettings();
      if (settings.kill_switch_active === 1) return;

      // Daily Organic Brand Awareness Posting
      if (settings.organic_autopilot_enabled === 1) {
        await runOrganicAutopilotTick();
      }

      // Paid Ads Autopilot
      if (settings.autopilot_enabled === 1) {
        const db = getDb();
        const lastRun = db
          .prepare("SELECT started_at FROM autopilot_runs ORDER BY id DESC LIMIT 1")
          .get() as { started_at?: string } | undefined;

        const intervalMs = Math.max(5, settings.autopilot_interval_minutes) * 60 * 1000;
        const lastTime = lastRun?.started_at
          ? new Date(lastRun.started_at + "Z").getTime()
          : 0;

        if (Date.now() - lastTime >= intervalMs) {
          await runAutopilotCycle("SCHEDULED");
        }
      }
    } catch (err) {
      console.error("[Starex Scheduler] Cycle error:", err);
    }
  }, 60_000);

  if (typeof globalThis.__starexSchedulerTimer.unref === "function") {
    globalThis.__starexSchedulerTimer.unref();
  }
}
