import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runSeasonalMerchandising } from "@/lib/merchandiser";

export const dynamic = "force-dynamic";

const RunSchema = z.object({
  product_id: z.number().int().positive().optional(),
  season_override: z
    .enum([
      "BACK_TO_SCHOOL",
      "EVERYDAY",
      "FESTIVE_PARTY",
      "RAINY_OUTERWEAR",
      "SUMMER",
      "FOOTWEAR",
    ])
    .optional(),
  include_organic: z.boolean().optional(),
  include_paid_ad: z.boolean().optional(),
  format: z.enum(["STATIC_IMAGE", "REEL_VIDEO"]).optional(),
  kid_model_id: z.number().int().positive().optional(),
  force_mode: z.enum(["AUTOPILOT", "APPROVAL"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = RunSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const result = await runSeasonalMerchandising({
      productId: d.product_id,
      seasonOverride: d.season_override,
      includeOrganic: d.include_organic,
      includePaidAd: d.include_paid_ad,
      format: d.format,
      kidModelId: d.kid_model_id,
      forceMode: d.force_mode,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Merchandiser run failed" },
      { status: 500 }
    );
  }
}
