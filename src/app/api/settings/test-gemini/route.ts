import { NextResponse } from "next/server";
import { testGeminiConnection } from "@/lib/ai";

export const dynamic = "force-dynamic";

export async function POST() {
  const result = await testGeminiConnection();
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
