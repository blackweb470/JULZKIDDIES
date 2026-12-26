import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSalesOrder,
  getSalesTotals,
  listSalesOrders,
  logAutopilotAction,
} from "@/lib/db";

export const dynamic = "force-dynamic";

const Schema = z.object({
  ad_id: z.number().int().positive().nullable().optional(),
  product_id: z.number().int().positive().nullable().optional(),
  channel: z.enum(["INSTAGRAM_DM", "WHATSAPP", "OTHER"]),
  customer_handle: z.string().max(80).optional(),
  amount_cents: z.number().int().min(1),
  quantity: z.number().int().min(1).max(1000).optional(),
  notes: z.string().max(400).optional(),
});

export async function GET() {
  return NextResponse.json({
    orders: listSalesOrders(100),
    sales_totals: getSalesTotals(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid sales order payload." }, { status: 400 });
    }
    const order = createSalesOrder(parsed.data);
    logAutopilotAction({
      runId: null,
      actionType: "SALE_LOGGED",
      adId: order.ad_id,
      reasoning: `Logged ${order.channel} paid order: $${(order.amount_cents / 100).toFixed(2)} (${order.quantity} item${order.quantity > 1 ? "s" : ""})${order.ad_name ? ` attributed to "${order.ad_name}"` : ""}.`,
      payload: {
        order_id: order.id,
        channel: order.channel,
        amount_cents: order.amount_cents,
        ad_id: order.ad_id,
      },
    });
    return NextResponse.json(
      { order, sales_totals: getSalesTotals() },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to log sale" },
      { status: 500 }
    );
  }
}
