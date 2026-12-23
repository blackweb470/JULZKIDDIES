import { NextRequest, NextResponse } from "next/server";
import { deleteKidModel, getKidModelById } from "@/lib/db";
import { deleteStorageFileSafe } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(id);
  const existing = getKidModelById(numId);
  if (!existing) {
    return NextResponse.json({ error: "Model not found" }, { status: 404 });
  }
  deleteKidModel(numId);
  await deleteStorageFileSafe(existing.image_path);
  return NextResponse.json({ ok: true });
}
