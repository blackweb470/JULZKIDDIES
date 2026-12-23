import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sanitizeSettingsForClient } from "@/lib/db";
import { resetKillSwitch, triggerEmergencyKillSwitch } from "@/lib/guardrails";
import { pauseMetaAd } from "@/lib/meta";

export const dynamic = "force-dynamic";

const Schema = z.object({
  action: z.enum(["ACTIVATE", "RESET"]),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Expected { action: 'ACTIVATE' | 'RESET' }" },
        { status: 400 }
      );
    }

    if (parsed.data.action === "ACTIVATE") {
      const result = await triggerEmergencyKillSwitch(pauseMetaAd);
      return NextResponse.json({
        ok: true,
        action: "ACTIVATE",
        ...result,
        settings: sanitizeSettingsForClient(),
      });
    }

    resetKillSwitch();
    return NextResponse.json({
      ok: true,
      action: "RESET",
      settings: sanitizeSettingsForClient(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Kill switch error" },
      { status: 500 }
    );
  }
}
