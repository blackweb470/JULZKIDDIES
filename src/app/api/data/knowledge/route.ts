import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createBrandKnowledge,
  listBrandKnowledge,
  logAutopilotAction,
} from "@/lib/db";

export const dynamic = "force-dynamic";

const Schema = z.object({
  category: z.enum([
    "SIZING_GUIDE",
    "SHIPPING_POLICY",
    "OFFER_PROMO",
    "PAYMENT_INFO",
    "CUSTOMER_PERSONA",
    "CUSTOM_RULE",
  ]),
  title: z.string().min(1).max(120),
  content: z.string().min(1).max(1500),
});

export async function GET() {
  return NextResponse.json({ knowledge: listBrandKnowledge() });
}

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid knowledge entry." }, { status: 400 });
    }
    const item = createBrandKnowledge(parsed.data);
    logAutopilotAction({
      runId: null,
      actionType: "BRAND_KNOWLEDGE_UPDATE",
      reasoning: `Added brand knowledge [${item.category}] "${item.title}" — now visible to all AI agents.`,
      payload: { id: item.id, category: item.category, title: item.title },
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save knowledge" },
      { status: 500 }
    );
  }
}
