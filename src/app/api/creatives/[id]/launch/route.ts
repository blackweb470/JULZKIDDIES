import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCreativeById, getDb, getRawSettings } from "@/lib/db";
import { GuardrailError } from "@/lib/guardrails";
import { launchCreativeAsAd } from "@/lib/meta";
import {
  claimCreativeForLaunchInSupabase,
  hydrateCoreFromSupabase,
  releaseCreativeLaunchLockInSupabase,
  upsertAdInSupabase,
  upsertCampaignInSupabase,
  upsertCreativeInSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const LaunchSchema = z.object({
  daily_budget_cents: z.number().int().min(100).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let claimedCreativeId: number | null = null;
  try {
    await hydrateCoreFromSupabase(true);
    const { id } = await context.params;
    const creativeId = Number(id);
    const creative = getCreativeById(creativeId);
    if (!creative) {
      return NextResponse.json({ error: "Creative not found" }, { status: 404 });
    }
    if (creative.status === "GENERATING") {
      return NextResponse.json(
        { error: "Creative is still rendering. Try again when ready." },
        { status: 409 }
      );
    }
    if (creative.status === "LAUNCHED" || (creative.status as string) === "LAUNCHING") {
      return NextResponse.json(
        { error: "This creative is already launched or currently launching — duplicate prevented." },
        { status: 409 }
      );
    }
    if (creative.status === "FAILED") {
      return NextResponse.json(
        { error: "Cannot launch a failed creative." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existingAd = db
      .prepare(
        "SELECT id, meta_ad_id, status FROM ads WHERE creative_id = ? AND status IN ('ACTIVE', 'PAUSED') ORDER BY id DESC LIMIT 1"
      )
      .get(creative.id) as { id: number; meta_ad_id: string | null; status: string } | undefined;
    if (existingAd) {
      return NextResponse.json(
        { error: `An ad (#${existingAd.id}) is already launched for this creative — duplicate prevented.` },
        { status: 409 }
      );
    }

    // Atomic Supabase lock: prevents double-clicks / concurrent requests from creating 2 Meta ads
    const claimed = await claimCreativeForLaunchInSupabase(creative.id);
    if (!claimed) {
      return NextResponse.json(
        { error: "This creative is already being launched — duplicate prevented." },
        { status: 409 }
      );
    }
    claimedCreativeId = creative.id;

    let dailyBudgetCents: number | undefined;
    try {
      const text = await req.text();
      if (text) {
        const parsed = LaunchSchema.safeParse(JSON.parse(text));
        if (parsed.success) dailyBudgetCents = parsed.data.daily_budget_cents;
      }
    } catch {
      // allow empty body
    }

    const settings = getRawSettings();
    const budget = dailyBudgetCents ?? settings.initial_test_budget_cents;

    const result = await launchCreativeAsAd({
      settings,
      creative,
      dailyBudgetCents: budget,
    });
    claimedCreativeId = null;

    const campaign = db
      .prepare("SELECT * FROM campaigns WHERE id = ?")
      .get(result.ad.campaign_id) as Record<string, unknown> | undefined;
    const updatedCreative = getCreativeById(creative.id);
    await Promise.all([
      campaign ? upsertCampaignInSupabase(campaign) : Promise.resolve(),
      upsertAdInSupabase(result.ad as unknown as Record<string, unknown>),
      updatedCreative
        ? upsertCreativeInSupabase(updatedCreative as unknown as Record<string, unknown>)
        : Promise.resolve(),
    ]);

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (claimedCreativeId !== null) {
      await releaseCreativeLaunchLockInSupabase(claimedCreativeId);
    }
    if (err instanceof GuardrailError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to launch ad" },
      { status: 500 }
    );
  }
}
