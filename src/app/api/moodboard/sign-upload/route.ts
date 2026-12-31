import { NextRequest, NextResponse } from "next/server";
import { sanitizeFilename } from "@/lib/storage";

export const dynamic = "force-dynamic";

const DEFAULT_SUPABASE_URL = "https://slxmckkfvndhlqxaheko.supabase.co";
const BUCKET_NAME = "julz-media";

/**
 * Generates a short-lived Supabase Storage signed upload URL so large phone videos
 * (up to 50 MB) upload directly from the browser to Supabase Storage without hitting
 * Vercel's 4.5 MB serverless request body limit (HTTP 413).
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      filename?: string;
      mime_type?: string;
      size_bytes?: number;
    };

    const filename = String(body.filename || "training-clip.mp4");
    const mime = String(body.mime_type || "");
    const sizeBytes = Number(body.size_bytes || 0);

    if (sizeBytes > 50 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File must be under 50 MB." },
        { status: 400 }
      );
    }

    const isAllowed =
      mime.startsWith("image/") ||
      mime.startsWith("video/") ||
      /\.(png|jpg|jpeg|webp|mp4|webm|mov)$/i.test(filename);
    if (!isAllowed) {
      return NextResponse.json(
        { error: "Supported formats: MP4, MOV, WebM videos or PNG, JPG, WebP photos." },
        { status: 400 }
      );
    }

    const supabaseUrl = (
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
      process.env.SUPABASE_URL?.trim() ||
      DEFAULT_SUPABASE_URL
    ).replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
    if (!serviceKey) {
      return NextResponse.json(
        { error: "SUPABASE_SERVICE_ROLE_KEY is missing on the server." },
        { status: 500 }
      );
    }

    const safe = sanitizeFilename(filename) || `clip-${Date.now()}.mp4`;
    const objectPath = `references/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safe}`;

    const signRes = await fetch(
      `${supabaseUrl}/storage/v1/object/upload/sign/${BUCKET_NAME}/${objectPath}`,
      {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      }
    );

    const signJson = (await signRes.json().catch(() => ({}))) as {
      url?: string;
      token?: string;
      error?: string;
      message?: string;
    };

    if (!signRes.ok || !signJson.url) {
      return NextResponse.json(
        {
          error:
            signJson.message ||
            signJson.error ||
            `Could not create Supabase upload URL (HTTP ${signRes.status})`,
        },
        { status: 500 }
      );
    }

    const signedUrl = signJson.url.startsWith("http")
      ? signJson.url
      : `${supabaseUrl}/storage/v1${signJson.url.startsWith("/") ? "" : "/"}${signJson.url}`;

    return NextResponse.json({
      signed_url: signedUrl,
      object_path: objectPath,
      token: signJson.token || null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to prepare upload" },
      { status: 500 }
    );
  }
}
