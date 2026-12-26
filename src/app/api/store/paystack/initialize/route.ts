import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { findStoreOrderByRefOrTracking } from "@/lib/db";
import { initializePaystackTransaction } from "@/lib/paystack";
import {
  hydrateOrdersFromSupabase,
  updateStoreOrderInSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

const Schema = z.object({
  order_ref: z.string().trim().min(3, "Order reference is required").max(40),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    await hydrateOrdersFromSupabase(true);
    const order = findStoreOrderByRefOrTracking(parsed.data.order_ref);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (order.status === "PAID") {
      return NextResponse.json({ error: "Order is already paid." }, { status: 400 });
    }

    const callbackUrl = `${req.nextUrl.origin}/store/paystack-callback`;
    const result = await initializePaystackTransaction({ order, callbackUrl });
    if (result.reference) {
      await updateStoreOrderInSupabase(order.order_ref, {
        paystack_reference: result.reference,
      });
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Paystack initialization failed" },
      { status: 500 }
    );
  }
}
