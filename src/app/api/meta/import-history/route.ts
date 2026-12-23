import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { importHistoricalMetaAds } from "@/lib/meta";

export const dynamic = "force-dynamic";

const Schema = z.object({
  date_preset: z.enum(["last_30d", "last_90d", "maximum"]).optional(),
  demo: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    let datePreset: "last_30d" | "last_90d" | "maximum" = "last_90d";
    let demo = false;
    try {
      const text = await req.text();
      if (text) {
        const parsed = Schema.safeParse(JSON.parse(text));
        if (parsed.success) {
          if (parsed.data.date_preset) datePreset = parsed.data.date_preset;
          if (parsed.data.demo !== undefined) demo = parsed.data.demo;
        }
      }
    } catch {
      // default args
    }

    const result = await importHistoricalMetaAds({ datePreset, demo });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "Import failed" },
      { status: 500 }
    );
  }
}
