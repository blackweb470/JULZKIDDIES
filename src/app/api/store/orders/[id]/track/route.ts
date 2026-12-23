import { NextRequest, NextResponse } from "next/server";
import { getStoreOrderById } from "@/lib/db";
import { trackShipment } from "@/lib/tship";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const order = getStoreOrderById(Number(id));
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (!order.tship_shipment_id) {
      return NextResponse.json(
        { error: "No shipment booked for this order yet." },
        { status: 400 }
      );
    }
    const tracking = await trackShipment(undefined, order.tship_shipment_id);
    return NextResponse.json({ order_ref: order.order_ref, tracking });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Tracking lookup failed" },
      { status: 500 }
    );
  }
}
