import { NextRequest, NextResponse } from "next/server";
import { getRawSettings, listProducts } from "@/lib/db";
import { scoutPinterestAesthetics } from "@/lib/pinterest";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    let missionPrompt: string | undefined;
    try {
      const text = await req.text();
      if (text) {
        const body = JSON.parse(text);
        if (typeof body.mission_prompt === "string") {
          missionPrompt = body.mission_prompt;
        }
      }
    } catch {
      // ignore empty body
    }

    const result = await scoutPinterestAesthetics({
      settings: getRawSettings(),
      products: listProducts(),
      missionPrompt,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Pinterest scout failed" },
      { status: 500 }
    );
  }
}
