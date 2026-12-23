import { NextRequest, NextResponse } from "next/server";
import { refreshSocialPostsForTrends } from "@/lib/organic";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      max_edits?: number;
      generate_trend_video_ad?: boolean;
    };
    const result = await refreshSocialPostsForTrends({
      maxEdits: typeof body.max_edits === "number" ? body.max_edits : 5,
      generateTrendVideoAd: Boolean(body.generate_trend_video_ad),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Trend refresh failed" },
      { status: 500 }
    );
  }
}
