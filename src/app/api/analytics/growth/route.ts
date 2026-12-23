import { NextResponse } from "next/server";
import { computeGrowthAnalytics } from "@/lib/growth-intelligence";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(computeGrowthAnalytics());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compute growth analytics" },
      { status: 500 }
    );
  }
}
