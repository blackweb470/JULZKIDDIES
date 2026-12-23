import path from "node:path";

export type StorageSubdir =
  | "brand"
  | "products"
  | "models"
  | "references"
  | "creatives/images"
  | "creatives/videos";

const DEFAULT_SUPABASE_URL = "https://slxmckkfvndhlqxaheko.supabase.co";
const BUCKET_NAME = "julz-media";

function getSupabaseStorageConfig() {
  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    DEFAULT_SUPABASE_URL
  ).replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (!serviceKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required in .env.local for Supabase Storage (julz-media)."
    );
  }
  return { url, serviceKey, bucket: BUCKET_NAME };
}

export function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function normalizeObjectPath(relativePath: string): string {
  const clean = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!clean || clean.includes("..")) {
    throw new Error("Invalid storage path (path traversal blocked).");
  }
  return clean;
}

export function getPublicStorageUrl(relativePath: string): string {
  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    DEFAULT_SUPABASE_URL
  ).replace(/\/+$/, "");
  const clean = normalizeObjectPath(relativePath);
  return `${url}/storage/v1/object/public/${BUCKET_NAME}/${clean}`;
}

export async function saveBuffer(
  subdir: StorageSubdir,
  filename: string,
  buffer: Buffer
): Promise<string> {
  const { url, serviceKey, bucket } = getSupabaseStorageConfig();
  const safe = sanitizeFilename(filename) || `asset-${Date.now()}`;
  const fullName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safe}`;
  const objectPath = `${subdir}/${fullName}`.replace(/\\/g, "/");
  const mimeType = getMimeType(fullName);

  const res = await fetch(`${url}/storage/v1/object/${bucket}/${objectPath}`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": mimeType,
      "x-upsert": "true",
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Supabase Storage upload failed (HTTP ${res.status}): ${errText.slice(0, 180)}`
    );
  }

  return objectPath;
}

export async function readStorageFile(relativePath: string): Promise<{
  buffer: Buffer;
  fullPath: string;
  mimeType: string;
}> {
  const clean = normalizeObjectPath(relativePath);
  const publicUrl = getPublicStorageUrl(clean);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";

  const res = await fetch(publicUrl, {
    headers: serviceKey
      ? { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
      : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Storage file not found in Supabase (${res.status}): ${clean}`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  return {
    buffer,
    fullPath: publicUrl,
    mimeType: res.headers.get("content-type") || getMimeType(clean),
  };
}

export async function deleteStorageFileSafe(
  relativePath: string | null | undefined
): Promise<void> {
  if (!relativePath) return;
  try {
    const { url, serviceKey, bucket } = getSupabaseStorageConfig();
    const clean = normalizeObjectPath(relativePath);
    await fetch(`${url}/storage/v1/object/${bucket}`, {
      method: "DELETE",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: [clean] }),
    });
  } catch {
    // ignore cleanup failures
  }
}

export function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml";
    case ".gif":
      return "image/gif";
    case ".mp4":
      return "video/mp4";
    case ".webm":
      return "video/webm";
    default:
      return "application/octet-stream";
  }
}

export function mediaUrl(relativePath: string | null | undefined): string | null {
  if (!relativePath) return null;
  const clean = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  return `/api/media/${clean}`;
}
