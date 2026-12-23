import { NextRequest, NextResponse } from "next/server";
import { getDb, sanitizeSettingsForClient } from "@/lib/db";
import { saveBuffer } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("logo");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Logo image file is required." }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Logo must be under 10 MB." }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const logoPath = await saveBuffer("brand", file.name || "logo.png", bytes);
    getDb()
      .prepare(
        "UPDATE brand_settings SET brand_logo_path = ?, updated_at = datetime('now') WHERE id = 1"
      )
      .run(logoPath);

    return NextResponse.json({
      ok: true,
      logo_path: logoPath,
      settings: sanitizeSettingsForClient(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload logo" },
      { status: 500 }
    );
  }
}
