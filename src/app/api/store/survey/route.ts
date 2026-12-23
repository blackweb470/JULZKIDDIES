import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logProjectMemory, saveStoreOrderSurvey } from "@/lib/db";

export const dynamic = "force-dynamic";

const SurveySchema = z.object({
  order_ref: z.string().trim().min(3).max(40),
  survey_source: z.string().trim().min(2).max(80),
  survey_note: z.string().trim().max(400).optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = SurveySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid survey response" }, { status: 400 });
    }
    const updated = saveStoreOrderSurvey(parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    logProjectMemory({
      category: "ORDER_CHANNEL",
      title: `Post-Purchase Survey: ${parsed.data.survey_source}`,
      detail: `Order ${updated.order_ref} reported hearing about us via "${parsed.data.survey_source}"${parsed.data.survey_note ? ` — "${parsed.data.survey_note}"` : ""}.`,
    });
    return NextResponse.json({
      ok: true,
      order_ref: updated.order_ref,
      survey_source: updated.survey_source,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save survey" },
      { status: 500 }
    );
  }
}
