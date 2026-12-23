import { NextResponse } from "next/server";
import { listAdsWithDetails } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ads: listAdsWithDetails() });
}
