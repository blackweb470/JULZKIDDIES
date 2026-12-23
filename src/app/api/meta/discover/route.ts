import { NextResponse } from "next/server";
import { discoverMetaAssets } from "@/lib/meta";

export const dynamic = "force-dynamic";

export async function POST() {
  const result = await discoverMetaAssets();
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
