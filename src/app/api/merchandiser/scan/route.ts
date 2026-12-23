import { NextRequest, NextResponse } from "next/server";
import { scanCatalogForSeason } from "@/lib/merchandiser";
import type { SeasonTag } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const seasonParam = req.nextUrl.searchParams.get("season") as SeasonTag | null;
    const limit = Math.min(20, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 8));
    const result = scanCatalogForSeason({
      seasonOverride: seasonParam || undefined,
      limit,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Scan failed" },
      { status: 500 }
    );
  }
}
