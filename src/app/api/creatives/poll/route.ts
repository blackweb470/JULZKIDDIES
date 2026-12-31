import { NextResponse } from "next/server";
import { pollGeneratingCreatives } from "@/lib/video-poller";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const report = await pollGeneratingCreatives();
    return NextResponse.json({ ok: true, ...report });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Poll failed" },
      { status: 500 }
    );
  }
}

export async function POST() {
  return GET();
}
