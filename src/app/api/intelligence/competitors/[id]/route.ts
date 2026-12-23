import { NextRequest, NextResponse } from "next/server";
import { deleteCompetitor } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  deleteCompetitor(Number(id));
  return NextResponse.json({ ok: true });
}
