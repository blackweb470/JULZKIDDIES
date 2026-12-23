import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { upsertAbandonedCart } from "@/lib/db";

export const dynamic = "force-dynamic";

const CartSchema = z.object({
  session_id: z.string().trim().min(4).max(120),
  customer_name: z.string().trim().max(120).optional().default(""),
  customer_email: z.string().trim().max(120).optional().default(""),
  customer_phone: z.string().trim().max(40).optional().default(""),
  utm_source: z.string().trim().max(120).optional().default(""),
  utm_campaign: z.string().trim().max(160).optional().default(""),
  subtotal_cents: z.number().int().min(0).max(500_000_000),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        product_name: z.string().trim().max(160),
        image_path: z.string().trim().max(300).optional().default(""),
        size: z.string().trim().max(30),
        quantity: z.number().int().min(1).max(50),
        unit_price_cents: z.number().int().min(0),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = CartSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart snapshot" }, { status: 400 });
    }
    const cart = upsertAbandonedCart(parsed.data);
    return NextResponse.json({ ok: true, id: cart.id, status: cart.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save cart" },
      { status: 500 }
    );
  }
}
