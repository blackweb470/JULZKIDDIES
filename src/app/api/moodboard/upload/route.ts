import { NextRequest, NextResponse } from "next/server";
import { saveUploadedReference } from "@/lib/pinterest";
import { upsertReferenceInSupabase } from "@/lib/supabase-products";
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
    const title = String(form.get("title") || "Personal Training Clip").trim();
    const rawType = String(form.get("ugc_type") || "GRWM_REEL");
    const ugcType = (VALID_TYPES.has(rawType) ? rawType : "GRWM_REEL") as UgcContentType;
    const notes = String(form.get("notes") || "").trim();
    const file = form.get("file") ?? form.get("image");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please choose a video (MP4/WebM) or photo (PNG/JPG/WebP) to upload." },
        { status: 400 }
      );
    }
    if (file.size > 20 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File must be under 20 MB (Supabase Storage bucket limit)." },
        { status: 400 }
      );
    }

    const mime = file.type || "";
    const isAllowed =
      mime.startsWith("image/") ||
      mime === "video/mp4" ||
      mime === "video/webm" ||
      /\.(png|jpg|jpeg|webp|mp4|webm)$/i.test(file.name);

    if (!isAllowed) {
      return NextResponse.json(
        { error: "Supported formats: MP4, WebM videos or PNG, JPG, WebP photos." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const sample = await saveUploadedReference({
      fileBuffer: buffer,
      filename: file.name || (mime.startsWith("video/") ? "training-video.mp4" : "training-photo.png"),
      mimeType: mime || (file.name.endsWith(".mp4") ? "video/mp4" : "image/png"),
      title,
      ugcType,
      notes,
    });

    await upsertReferenceInSupabase({
      title: sample.title,
      source_type: sample.source_type,
      source_url: sample.source_url,
      image_path: sample.image_path,
      video_path: sample.video_path ?? null,
      media_kind: sample.media_kind ?? "IMAGE",
      ugc_type: sample.ugc_type,
      aesthetic_dna: sample.aesthetic_dna,
      lighting_notes: sample.lighting_notes,
      framing_notes: sample.framing_notes,
      motion_dna: sample.motion_dna ?? "",
      hook_formula: sample.hook_formula ?? "",
    });

    return NextResponse.json({ sample }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
