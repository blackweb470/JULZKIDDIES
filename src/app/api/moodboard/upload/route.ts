import { NextRequest, NextResponse } from "next/server";
import { saveUploadedReference } from "@/lib/pinterest";
import type { UgcContentType } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_TYPES = new Set<string>([
  "MIRROR_TRY_ON",
  "STREET_CANDID",
  "GRWM_REEL",
  "UNBOXING",
  "MACRO_FABRIC",
  "BEFORE_AFTER",
  "TESTIMONIAL",
  "OUTFIT_TRANSITION",
]);

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const title = String(form.get("title") || "Reference Sample").trim();
    const rawType = String(form.get("ugc_type") || "MIRROR_TRY_ON");
    const ugcType = (VALID_TYPES.has(rawType) ? rawType : "MIRROR_TRY_ON") as UgcContentType;
    const notes = String(form.get("notes") || "").trim();
    const file = form.get("image");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Reference image is required." }, { status: 400 });
    }
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "Image must be under 15 MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const sample = await saveUploadedReference({
      fileBuffer: buffer,
      filename: file.name || "reference.png",
      mimeType: file.type || "image/png",
      title,
      ugcType,
      notes,
    });

    return NextResponse.json({ sample }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
