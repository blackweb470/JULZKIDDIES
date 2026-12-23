import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteContentPillar, updateContentPillar } from "@/lib/db";

export const dynamic = "force-dynamic";

const PatchSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  goal: z.enum(["BRAND_AWARENESS", "EDUCATION", "SOCIAL_PROOF", "LIFESTYLE", "SOFT_PROMO"]).optional(),
  description: z.string().max(400).optional(),
  target_share_pct: z.number().int().min(5).max(100).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const parsed = PatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid pillar update." }, { status: 400 });
  }
  const pillar = updateContentPillar(Number(id), parsed.data);
  if (!pillar) {
    return NextResponse.json({ error: "Pillar not found" }, { status: 404 });
  }
  return NextResponse.json({ pillar });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  deleteContentPillar(Number(id));
  return NextResponse.json({ ok: true });
}
