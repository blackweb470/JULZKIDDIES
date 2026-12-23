import { NextResponse } from "next/server";
import { syncAllToSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await syncAllToSupabase();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Supabase sync failed" },
      { status: 400 }
    );
  }
}
