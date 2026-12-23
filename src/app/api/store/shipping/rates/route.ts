import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPublicProductById } from "@/lib/db";
import { getShippingRates } from "@/lib/tship";

export const dynamic = "force-dynamic";

const RatesSchema = z.object({
  customer_name: z.string().trim().min(2).max(120).optional().default("Customer"),
  customer_email: z.string().trim().max(120).optional().default(""),
  customer_phone: z.string().trim().min(5).max(40).optional().default("+2348000000000"),
  delivery_address: z.string().trim().min(3).max(400),
  delivery_city: z.string().trim().min(2).max(80),
  delivery_state: z.string().trim().min(2).max(80),
  delivery_country: z.string().trim().min(2).max(4).optional().default("NG"),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = RatesSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const verifiedItems: Array<{
      name: string;
      description?: string;
      value_cents: number;
      weight_kg: number;
      quantity: number;
    }> = [];

    for (const item of d.items) {
      const prod = getPublicProductById(item.product_id);
      if (!prod) continue;
      verifiedItems.push({
        name: prod.name,
        description: prod.category,
        value_cents: prod.price_cents,
        weight_kg: prod.weight_kg || 0.5,
        quantity: item.quantity,
      });
    }

    if (verifiedItems.length === 0) {
      return NextResponse.json(
        { error: "No valid products in bag for rate quote." },
        { status: 400 }
      );
    }

    const result = await getShippingRates({
      customer: {
        name: d.customer_name,
        email: d.customer_email,
        phone: d.customer_phone,
        line1: d.delivery_address,
        city: d.delivery_city,
        state: d.delivery_state,
        country: d.delivery_country,
      },
      items: verifiedItems,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch rates" },
      { status: 500 }
    );
  }
}
