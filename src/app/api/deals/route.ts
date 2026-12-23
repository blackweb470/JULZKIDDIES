import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleInboundCustomerMessage } from "@/lib/closer";
import {
  getDealStats,
  listAdsWithDetails,
  listConversations,
  listProducts,
  sanitizeSettingsForClient,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    conversations: listConversations(100),
    stats: getDealStats(),
    products: listProducts(),
    ads: listAdsWithDetails(),
    settings: sanitizeSettingsForClient(),
  });
}

const SimSchema = z.object({
  channel: z.enum(["INSTAGRAM_DM", "WHATSAPP"]),
  customer_handle: z.string().min(1).max(80),
  customer_name: z.string().max(80).optional(),
  body: z.string().min(1).max(1500),
  ad_id: z.number().int().positive().nullable().optional(),
  product_id: z.number().int().positive().nullable().optional(),
  auto_reply: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = SimSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid message payload." }, { status: 400 });
    }
    const d = parsed.data;
    const result = await handleInboundCustomerMessage({
      channel: d.channel,
      externalThreadId: `sim_${d.channel.toLowerCase()}_${d.customer_handle.replace(/[^a-z0-9]/gi, "").toLowerCase()}`,
      customerName: d.customer_name || d.customer_handle,
      customerHandle: d.customer_handle,
      body: d.body,
      adIdOverride: d.ad_id ?? null,
      productIdOverride: d.product_id ?? null,
      triggerAutoReply: d.auto_reply ?? true,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create conversation" },
      { status: 500 }
    );
  }
}
