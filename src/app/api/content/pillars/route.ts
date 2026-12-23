import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createContentPillar, listContentPillars } from "@/lib/db";

export const dynamic = "force-dynamic";

const Schema = z.object({
  name: z.string().min(1).max(80),
  goal: z.enum(["BRAND_AWARENESS", "EDUCATION", "SOCIAL_PROOF", "LIFESTYLE", "SOFT_PROMO"]),
  description: z.string().max(400).optional(),
  target_share_pct: z.number().int().min(5).max(100).optional(),
});

export async function GET() {
  return NextResponse.json({ pillars: listContentPillars() });
}

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid pillar payload." }, { status: 400 });
    }
    const pillar = createContentPillar(parsed.data);
    return NextResponse.json({ pillar }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create pillar" },
      { status: 500 }
    );
  }
}
