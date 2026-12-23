import { NextResponse } from "next/server";
import { mineVoiceOfCustomer } from "@/lib/growth-intelligence";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await mineVoiceOfCustomer();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "VoC mining failed" },
      { status: 500 }
    );
  }
}
