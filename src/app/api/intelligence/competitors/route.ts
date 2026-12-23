import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addCompetitor, listCompetitors } from "@/lib/db";

export const dynamic = "force-dynamic";

const Schema = z.object({
  name: z.string().min(1).max(80),
  ig_handle: z.string().max(60).optional(),
  notes: z.string().max(300).optional(),
});

export async function GET() {
  return NextResponse.json({ competitors: listCompetitors() });
}

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Competitor name is required." },
        { status: 400 }
      );
    }
    const competitor = addCompetitor(parsed.data);
    return NextResponse.json({ competitor }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add competitor" },
      { status: 500 }
    );
  }
}
