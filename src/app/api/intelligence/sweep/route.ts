import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runAgenticMission } from "@/lib/agent";

export const dynamic = "force-dynamic";

const SweepSchema = z.object({
  mission_prompt: z.string().max(400).optional(),
});

export async function POST(req: NextRequest) {
  try {
    let missionPrompt: string | undefined;
    try {
      const text = await req.text();
      if (text) {
        const parsed = SweepSchema.safeParse(JSON.parse(text));
        if (parsed.success) missionPrompt = parsed.data.mission_prompt;
      }
    } catch {
      // allow empty body
    }

    const result = await runAgenticMission({
      trigger: "MANUAL",
      mode: "INTEL_ONLY",
      missionPrompt,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Intel sweep failed" },
      { status: 500 }
    );
  }
}
