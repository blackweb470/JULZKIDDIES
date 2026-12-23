import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { importPinterestReference } from "@/lib/pinterest";

export const dynamic = "force-dynamic";

const Schema = z.object({
  url: z.string().url(),
  ugc_type: z.enum([
    "MIRROR_TRY_ON",
    "STREET_CANDID",
    "GRWM_REEL",
    "UNBOXING",
    "MACRO_FABRIC",
    "BEFORE_AFTER",
    "TESTIMONIAL",
    "OUTFIT_TRANSITION",
  ]),
  title: z.string().max(120).optional(),
  notes: z.string().max(400).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide a valid Pinterest URL and UGC content type." },
        { status: 400 }
      );
    }
    const sample = await importPinterestReference({
      url: parsed.data.url,
      ugcType: parsed.data.ugc_type,
      title: parsed.data.title,
      notes: parsed.data.notes,
    });
    return NextResponse.json({ sample }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to import Pinterest sample" },
      { status: 500 }
    );
  }
}
