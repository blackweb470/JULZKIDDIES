import { NextResponse } from "next/server";
import { syncOrganicPostInsights } from "@/lib/organic";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await syncOrganicPostInsights();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to sync organic insights" },
      { status: 500 }
    );
  }
}
