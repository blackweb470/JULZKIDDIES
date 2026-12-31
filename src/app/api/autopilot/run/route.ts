import { NextRequest, NextResponse } from "next/server";
import { runAutopilotCycle } from "@/lib/autopilot";
import { GuardrailError } from "@/lib/guardrails";
import { hydrateCoreFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const cronSecret = process.env.AUTOPILOT_CRON_SECRET?.trim();
    const headerSecret = req.headers.get("x-cron-secret")?.trim();
    const isCron = Boolean(headerSecret);

    if (isCron && cronSecret && headerSecret !== cronSecret) {
      return NextResponse.json({ error: "Invalid cron secret" }, { status: 401 });
    }

    await hydrateCoreFromSupabase();
    const run = await runAutopilotCycle(isCron ? "SCHEDULED" : "MANUAL");
    return NextResponse.json({ run });
  } catch (err) {
    if (err instanceof GuardrailError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Autopilot run failed" },
      { status: 500 }
    );
  }
}
