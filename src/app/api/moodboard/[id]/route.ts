import { NextRequest, NextResponse } from "next/server";
import { deleteReferenceSample, getReferenceSampleById } from "@/lib/db";
import { deleteStorageFileSafe } from "@/lib/storage";
import {
  deleteReferenceInSupabase,
  hydrateReferencesFromSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await hydrateReferencesFromSupabase(true);
  const sample = getReferenceSampleById(Number(id));
  if (sample?.image_path) {
    await deleteStorageFileSafe(sample.image_path);
  }
  if (sample?.video_path) {
    await deleteStorageFileSafe(sample.video_path);
  }
  await deleteReferenceInSupabase(Number(id));
  deleteReferenceSample(Number(id));
  return NextResponse.json({ ok: true });
}
