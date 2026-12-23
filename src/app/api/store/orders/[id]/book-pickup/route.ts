import { NextRequest, NextResponse } from "next/server";
import {
  getStoreOrderById,
  logAutopilotAction,
  logProjectMemory,
  updateStoreOrderStatus,
} from "@/lib/db";
import { arrangePickup } from "@/lib/tship";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const orderId = Number(id);
    const order = getStoreOrderById(orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (order.shipping_status === "PICKUP_SCHEDULED" && order.tship_shipment_id) {
      return NextResponse.json({
        order,
        already_booked: true,
        message: `Pickup already scheduled (${order.tracking_number || order.tship_shipment_id}).`,
      });
    }

    const rateId = order.tship_rate_id || `RT-SIM-MANUAL-${order.id}`;
    const pickup = await arrangePickup({
      rateId,
      pickupOption: "pickup",
    });

    const updated = updateStoreOrderStatus(order.id, {
      tship_shipment_id: pickup.shipment_id,
      tracking_number: pickup.tracking_number,
      shipping_status: "PICKUP_SCHEDULED",
    })!;

    logAutopilotAction({
      runId: null,
      actionType: "SHIPMENT_BOOKED",
      reasoning: `Booked Terminal Africa pickup for ${order.order_ref} (${order.carrier_name || "Courier"}). Tracking: ${pickup.tracking_number}.`,
    });

    logProjectMemory({
      category: "LOGISTICS",
      title: `Pickup Booked: ${order.order_ref}`,
      detail: `Carrier: ${order.carrier_name || "TShip"}. Tracking: ${pickup.tracking_number} (${pickup.simulated ? "SIM" : "LIVE"}).`,
      metadata: { order_id: order.id, shipment_id: pickup.shipment_id },
    });

    return NextResponse.json({
      order: updated,
      pickup,
      already_booked: false,
      message: pickup.message,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to book pickup" },
      { status: 500 }
    );
  }
}
