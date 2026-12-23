import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { findStoreOrderByRefOrTracking } from "@/lib/db";
import { initializePaystackTransaction } from "@/lib/paystack";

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

    const order = findStoreOrderByRefOrTracking(parsed.data.order_ref);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (order.status === "PAID") {
      return NextResponse.json({ error: "Order is already paid." }, { status: 400 });
    }

    const callbackUrl = `${req.nextUrl.origin}/store/paystack-callback`;
    const result = await initializePaystackTransaction({ order, callbackUrl });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Paystack initialization failed" },
      { status: 500 }
    );
  }
}
