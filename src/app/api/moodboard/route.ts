import { NextResponse } from "next/server";
import { listReferenceSamples } from "@/lib/db";
import { hydrateReferencesFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

export async function GET() {
  await hydrateReferencesFromSupabase(true);
  return NextResponse.json({ samples: listReferenceSamples() });
}
