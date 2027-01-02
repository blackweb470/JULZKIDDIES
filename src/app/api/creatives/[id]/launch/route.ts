import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCreativeById, getDb, getRawSettings } from "@/lib/db";
import { GuardrailError } from "@/lib/guardrails";
import { launchCreativeAsAd } from "@/lib/meta";
import {
  hydrateCoreFromSupabase,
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
  try {
    await hydrateCoreFromSupabase(true);
    const { id } = await context.params;
    const creative = getCreativeById(Number(id));
    if (!creative) {
      return NextResponse.json({ error: "Creative not found" }, { status: 404 });
    }
    if (creative.status === "GENERATING") {
      return NextResponse.json(
        { error: "Creative is still rendering. Try again when ready." },
        { status: 409 }
      );
    }
    if (creative.status === "FAILED") {
      return NextResponse.json(
        { error: "Cannot launch a failed creative." },
        { status: 400 }
      );
    }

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

    const db = getDb();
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
