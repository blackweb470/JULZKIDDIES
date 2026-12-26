import { NextRequest, NextResponse } from "next/server";
import { deleteBrandKnowledge } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  deleteBrandKnowledge(Number(id));
  return NextResponse.json({ ok: true });
}
