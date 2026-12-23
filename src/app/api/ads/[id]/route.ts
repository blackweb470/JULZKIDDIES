import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdById, getDb, getRawSettings, logAutopilotAction } from "@/lib/db";
import {
  assertNotKilled,
  GuardrailError,
  validateBudgetScale,
  validateNewAdLaunch,
} from "@/lib/guardrails";
import { pauseMetaAd, resumeMetaAd, updateMetaAdSetBudget } from "@/lib/meta";

export const dynamic = "force-dynamic";

const PatchAdSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED"]).optional(),
  daily_budget_cents: z.number().int().min(100).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const adId = Number(id);
    const ad = getAdById(adId);
    if (!ad) {
      return NextResponse.json({ error: "Ad not found" }, { status: 404 });
    }

    const parsed = PatchAdSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid ad update" }, { status: 400 });
    }

    const d = parsed.data;
    const settings = getRawSettings();
    const db = getDb();

    if (d.status === "ACTIVE" && ad.status !== "ACTIVE") {
      validateNewAdLaunch(settings, d.daily_budget_cents ?? ad.daily_budget_cents);
      await resumeMetaAd(ad.meta_ad_id, ad.mode);
      db.prepare("UPDATE ads SET status = 'ACTIVE' WHERE id = ?").run(adId);
      logAutopilotAction({
        runId: null,
        actionType: "NOTE",
        adId,
        reasoning: `Manually resumed ad "${ad.name}".`,
      });
    } else if (d.status === "PAUSED" && ad.status === "ACTIVE") {
      await pauseMetaAd(ad.meta_ad_id, ad.mode);
      db.prepare("UPDATE ads SET status = 'PAUSED' WHERE id = ?").run(adId);
      logAutopilotAction({
        runId: null,
        actionType: "NOTE",
        adId,
        reasoning: `Manually paused ad "${ad.name}".`,
      });
    }

    if (
      d.daily_budget_cents !== undefined &&
      d.daily_budget_cents !== ad.daily_budget_cents
    ) {
      if (d.daily_budget_cents > ad.daily_budget_cents) {
        assertNotKilled(settings);
        validateBudgetScale(settings, ad.daily_budget_cents, d.daily_budget_cents);
      }
      await updateMetaAdSetBudget(ad.meta_adset_id, d.daily_budget_cents, ad.mode);
      db.prepare("UPDATE ads SET daily_budget_cents = ? WHERE id = ?").run(
        d.daily_budget_cents,
        adId
      );
      logAutopilotAction({
        runId: null,
        actionType: d.daily_budget_cents > ad.daily_budget_cents ? "SCALE_WINNER" : "NOTE",
        adId,
        reasoning: `Updated "${ad.name}" daily budget from $${(ad.daily_budget_cents / 100).toFixed(2)} to $${(d.daily_budget_cents / 100).toFixed(2)}.`,
      });
    }

    return NextResponse.json({ ad: getAdById(adId) });
  } catch (err) {
    if (err instanceof GuardrailError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update ad" },
      { status: 500 }
    );
  }
}
