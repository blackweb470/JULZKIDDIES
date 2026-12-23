import { getDb, getRawSettings, logAutopilotAction } from "./db";
import type { BrandSettingsRow, SpendState } from "./types";

export class GuardrailError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "GuardrailError";
    this.code = code;
  }
}

export function assertNotKilled(settings?: BrandSettingsRow): void {
  const s = settings ?? getRawSettings();
  if (s.kill_switch_active === 1) {
    throw new GuardrailError(
      "KILL_SWITCH_ACTIVE",
      "Emergency Kill Switch is active. All ad launches, budget increases, and autopilot runs are blocked until you explicitly reset it."
    );
  }
}

export function getCurrentSpendState(settings?: BrandSettingsRow): SpendState {
  const s = settings ?? getRawSettings();
  const db = getDb();

  const activeAgg = db
    .prepare(
      `
      SELECT
        COALESCE(SUM(daily_budget_cents), 0) AS committed_daily_budget_cents,
        COUNT(*) AS active_ad_count
      FROM ads
      WHERE status = 'ACTIVE'
    `
    )
    .get() as { committed_daily_budget_cents: number; active_ad_count: number };

  const spendAgg = db
    .prepare(
      `
      SELECT COALESCE(SUM(latest.spend_cents), 0) AS total_spend_cents
      FROM (
        SELECT i.spend_cents
        FROM ad_insights i
        INNER JOIN (
          SELECT ad_id, MAX(id) AS max_id
          FROM ad_insights
          GROUP BY ad_id
        ) m ON i.id = m.max_id
      ) latest
    `
    )
    .get() as { total_spend_cents: number };

  const committed = Number(activeAgg.committed_daily_budget_cents || 0);
  const maxDaily = Number(s.max_daily_budget_cents || 0);
  const utilization =
    maxDaily > 0 ? Math.min(100, Math.round((committed / maxDaily) * 100)) : 0;

  return {
    committed_daily_budget_cents: committed,
    max_daily_budget_cents: maxDaily,
    remaining_daily_budget_cents: Math.max(0, maxDaily - committed),
    active_ad_count: Number(activeAgg.active_ad_count || 0),
    max_active_ads: Number(s.max_active_ads || 1),
    total_spend_cents: Number(spendAgg.total_spend_cents || 0),
    utilization_pct: utilization,
  };
}

export function validateNewAdLaunch(
  settings: BrandSettingsRow,
  requestedDailyBudgetCents: number
): void {
  assertNotKilled(settings);

  if (!Number.isFinite(requestedDailyBudgetCents) || requestedDailyBudgetCents < 100) {
    throw new GuardrailError(
      "INVALID_BUDGET",
      "Daily ad set budget must be at least $1.00 (100 cents)."
    );
  }

  const spend = getCurrentSpendState(settings);

  if (spend.active_ad_count >= settings.max_active_ads) {
    throw new GuardrailError(
      "MAX_ACTIVE_ADS",
      `Cannot launch ad: active ad count (${spend.active_ad_count}) has reached your hard cap of ${settings.max_active_ads}.`
    );
  }

  if (requestedDailyBudgetCents > settings.max_adset_daily_budget_cents) {
    throw new GuardrailError(
      "MAX_ADSET_BUDGET",
      `Requested budget ($${(requestedDailyBudgetCents / 100).toFixed(2)}/day) exceeds your per-ad-set cap ($${(settings.max_adset_daily_budget_cents / 100).toFixed(2)}/day).`
    );
  }

  if (
    spend.committed_daily_budget_cents + requestedDailyBudgetCents >
    settings.max_daily_budget_cents
  ) {
    throw new GuardrailError(
      "MAX_DAILY_BUDGET",
      `Cannot launch ad: committed daily budget ($${(spend.committed_daily_budget_cents / 100).toFixed(2)}) + new ad ($${(requestedDailyBudgetCents / 100).toFixed(2)}) exceeds your hard daily spend cap ($${(settings.max_daily_budget_cents / 100).toFixed(2)}).`
    );
  }
}

export function validateBudgetScale(
  settings: BrandSettingsRow,
  currentAdBudgetCents: number,
  proposedDailyBudgetCents: number
): void {
  assertNotKilled(settings);

  if (proposedDailyBudgetCents <= currentAdBudgetCents) {
    return;
  }

  const maxAllowedByStep = Math.floor(
    currentAdBudgetCents * (1 + settings.max_scale_step_pct / 100)
  );
  if (proposedDailyBudgetCents > maxAllowedByStep) {
    throw new GuardrailError(
      "MAX_SCALE_STEP",
      `Proposed budget ($${(proposedDailyBudgetCents / 100).toFixed(2)}) exceeds max scale step of +${settings.max_scale_step_pct}% (max $${(maxAllowedByStep / 100).toFixed(2)}).`
    );
  }

  if (proposedDailyBudgetCents > settings.max_adset_daily_budget_cents) {
    throw new GuardrailError(
      "MAX_ADSET_BUDGET",
      `Proposed budget ($${(proposedDailyBudgetCents / 100).toFixed(2)}) exceeds per-ad-set cap ($${(settings.max_adset_daily_budget_cents / 100).toFixed(2)}).`
    );
  }

  const spend = getCurrentSpendState(settings);
  const delta = proposedDailyBudgetCents - currentAdBudgetCents;
  if (spend.committed_daily_budget_cents + delta > settings.max_daily_budget_cents) {
    throw new GuardrailError(
      "MAX_DAILY_BUDGET",
      `Cannot scale ad: total daily budget would reach $${((spend.committed_daily_budget_cents + delta) / 100).toFixed(2)}, exceeding hard cap $${(settings.max_daily_budget_cents / 100).toFixed(2)}.`
    );
  }
}

export async function triggerEmergencyKillSwitch(
  pauseFn: (metaAdId: string, mode: "SIMULATION" | "LIVE") => Promise<void>
): Promise<{ pausedCount: number; errors: string[] }> {
  const db = getDb();
  db.prepare(
    "UPDATE brand_settings SET kill_switch_active = 1, autopilot_enabled = 0, updated_at = datetime('now') WHERE id = 1"
  ).run();

  const activeAds = db
    .prepare("SELECT id, meta_ad_id, name, mode FROM ads WHERE status = 'ACTIVE'")
    .all() as unknown as Array<{
    id: number;
    meta_ad_id: string;
    name: string;
    mode: "SIMULATION" | "LIVE";
  }>;

  const errors: string[] = [];
  let pausedCount = 0;

  for (const ad of activeAds) {
    try {
      await pauseFn(ad.meta_ad_id, ad.mode);
      db.prepare("UPDATE ads SET status = 'PAUSED' WHERE id = ?").run(ad.id);
      pausedCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Ad #${ad.id} (${ad.name}): ${msg}`);
      // Still mark paused locally to prevent future autopilot spend attempts
      db.prepare("UPDATE ads SET status = 'PAUSED' WHERE id = ?").run(ad.id);
    }
  }

  logAutopilotAction({
    runId: null,
    actionType: "KILL_SWITCH",
    reasoning: `Emergency Kill Switch activated. Autopilot disabled and ${pausedCount} active ad(s) paused immediately.`,
    payload: { pausedCount, errors },
  });

  return { pausedCount, errors };
}

export function resetKillSwitch(): void {
  const db = getDb();
  db.prepare(
    "UPDATE brand_settings SET kill_switch_active = 0, updated_at = datetime('now') WHERE id = 1"
  ).run();
  logAutopilotAction({
    runId: null,
    actionType: "RESET_KILL_SWITCH",
    reasoning: "Emergency Kill Switch cleared manually. Autopilot remains paused until you turn it back on.",
  });
}
