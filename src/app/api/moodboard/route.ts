import { NextResponse } from "next/server";
import { listReferenceSamples } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ samples: listReferenceSamples() });
}
