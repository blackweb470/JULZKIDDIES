import { NextResponse } from "next/server";
import { testMetaConnection } from "@/lib/meta";

export const dynamic = "force-dynamic";

export async function POST() {
  const result = await testMetaConnection();
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
