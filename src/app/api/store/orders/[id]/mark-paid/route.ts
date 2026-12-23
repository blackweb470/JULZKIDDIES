import { NextRequest, NextResponse } from "next/server";
import { markOrderPaidAndBookPickup } from "@/lib/fulfillment";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const result = await markOrderPaidAndBookPickup({ orderId });
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to confirm order";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Order not found" ? 404 : 500 }
    );
  }
}
