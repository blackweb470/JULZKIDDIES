import { NextResponse } from "next/server";
import { listCreatives } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ creatives: listCreatives() });
}
