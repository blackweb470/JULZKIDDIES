import { NextRequest, NextResponse } from "next/server";
import { saveUploadedReference } from "@/lib/pinterest";
import { readStorageFile } from "@/lib/storage";
import { upsertReferenceInSupabase } from "@/lib/supabase-products";
import type { UgcContentType } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
    const contentType = req.headers.get("content-type") || "";
    let title = "Personal Training Clip";
    let ugcType: UgcContentType = "GRWM_REEL";
    let notes = "";
    let filename = "training-video.mp4";
    let mimeType = "video/mp4";
    let buffer: Buffer;
    let existingObjectPath: string | undefined;

    if (contentType.includes("application/json")) {
      // Direct-to-Supabase signed upload flow (supports up to 50 MB videos on Vercel!)
      const body = (await req.json()) as {
        object_path?: string;
        filename?: string;
        mime_type?: string;
        title?: string;
        ugc_type?: string;
        notes?: string;
      };
      if (!body.object_path || !body.object_path.startsWith("references/")) {
        return NextResponse.json(
          { error: "Valid Supabase storage object_path is required." },
          { status: 400 }
        );
      }
      title = String(body.title || "Personal Training Clip").trim();
      const rawType = String(body.ugc_type || "GRWM_REEL");
      ugcType = (VALID_TYPES.has(rawType) ? rawType : "GRWM_REEL") as UgcContentType;
      notes = String(body.notes || "").trim();
      filename = String(body.filename || body.object_path.split("/").pop() || "clip.mp4");
      mimeType = String(body.mime_type || (/\.(mp4|webm|mov)$/i.test(filename) ? "video/mp4" : "image/png"));
      existingObjectPath = body.object_path;

      const stored = await readStorageFile(body.object_path);
      buffer = stored.buffer;
    } else {
      // Legacy small-file multipart FormData upload (< 4.5 MB)
      const form = await req.formData();
      title = String(form.get("title") || "Personal Training Clip").trim();
      const rawType = String(form.get("ugc_type") || "GRWM_REEL");
      ugcType = (VALID_TYPES.has(rawType) ? rawType : "GRWM_REEL") as UgcContentType;
      notes = String(form.get("notes") || "").trim();
      const file = form.get("file") ?? form.get("image");

      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json(
          { error: "Please choose a video (MP4/MOV/WebM) or photo (PNG/JPG/WebP) to upload." },
          { status: 400 }
        );
      }
      if (file.size > 50 * 1024 * 1024) {
        return NextResponse.json(
          { error: "File must be under 50 MB." },
          { status: 400 }
        );
      }

      const mime = file.type || "";
      const isAllowed =
        mime.startsWith("image/") ||
        mime.startsWith("video/") ||
        /\.(png|jpg|jpeg|webp|mp4|webm|mov)$/i.test(file.name);

      if (!isAllowed) {
        return NextResponse.json(
          { error: "Supported formats: MP4, MOV, WebM videos or PNG, JPG, WebP photos." },
          { status: 400 }
        );
      }

      filename = file.name || (mime.startsWith("video/") ? "training-video.mp4" : "training-photo.png");
      mimeType = mime || (/\.(mp4|webm|mov)$/i.test(filename) ? "video/mp4" : "image/png");
      buffer = Buffer.from(await file.arrayBuffer());
    }

    const sample = await saveUploadedReference({
      fileBuffer: buffer,
      filename,
      mimeType,
      title,
      ugcType,
      notes,
      existingObjectPath,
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
