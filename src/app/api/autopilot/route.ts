import { NextResponse } from "next/server";
import { listAutopilotRunsWithActions } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ runs: listAutopilotRunsWithActions(25) });
}
