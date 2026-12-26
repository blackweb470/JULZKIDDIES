import { NextRequest, NextResponse } from "next/server";
import { findStoreOrderByRefOrTracking } from "@/lib/db";
import { hydrateOrdersFromSupabase } from "@/lib/supabase-products";
import { trackShipment } from "@/lib/tship";

export const dynamic = "force-dynamic";

/**
 * Public order tracking endpoint via Order Ref (JULZ-XXXXX),
 * Tracking Number (TRK-...), or Terminal Africa Shipment ID (SH-...).
 * Never exposes private street address or phone number publicly.
 */
export async function GET(req: NextRequest) {
  try {
    const q = (req.nextUrl.searchParams.get("q") || "").trim();
    if (!q || q.length < 3) {
      return NextResponse.json(
        { error: "Enter your Order Ref (JULZ-...), Tracking Number, or TShip Shipment ID." },
        { status: 400 }
      );
    }

    await hydrateOrdersFromSupabase();
    const order = findStoreOrderByRefOrTracking(q);

    if (order) {
      let tracking: {
        shipment_id: string | null;
        status: string;
        events: Array<{ description: string; date: string }>;
        simulated: boolean;
      };

      if (order.tship_shipment_id) {
        try {
          const live = await trackShipment(undefined, order.tship_shipment_id);
          tracking = {
            shipment_id: live.shipment_id,
            status: live.status,
            events: live.events,
            simulated: live.simulated,
          };
        } catch {
          tracking = {
            shipment_id: order.tship_shipment_id,
            status: order.shipping_status,
            events: [
              { description: "Order placed at Julz Kiddies", date: order.created_at },
              { description: `Current delivery status: ${order.shipping_status}`, date: new Date().toISOString() },
            ],
            simulated: true,
          };
        }
      } else {
        tracking = {
          shipment_id: null,
          status: order.shipping_status,
          events:
            order.status === "PAID"
              ? [
                  { description: "Order placed at Julz Kiddies", date: order.created_at },
                  { description: "Payment verified — preparing parcel for courier pickup", date: new Date().toISOString() },
                ]
              : [
                  { description: "Order received — awaiting payment verification", date: order.created_at },
                ],
          simulated: true,
        };
      }

      return NextResponse.json({
        ok: true,
        order: {
          order_ref: order.order_ref,
          status: order.status,
          shipping_status: order.shipping_status,
          carrier_name: order.carrier_name,
          tracking_number: order.tracking_number,
          delivery_city: order.delivery_city,
          delivery_state: order.delivery_state,
          items: order.items.map((i) => ({
            product_name: i.product_name,
            size: i.size,
            quantity: i.quantity,
          })),
          total_cents: order.total_cents,
          created_at: order.created_at,
        },
        tracking,
      });
    }

    // External Terminal Africa shipment ID lookup (for orders already booked on TShip)
    if (/^(SH-|TRK-)/i.test(q) || q.length >= 8) {
      try {
        const live = await trackShipment(undefined, q);
        return NextResponse.json({
          ok: true,
          order: null,
          tracking: live,
        });
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "No matching shipment found." },
          { status: 404 }
        );
      }
    }

    return NextResponse.json(
      { error: "No matching Julz Kiddies order or Terminal Africa shipment found." },
      { status: 404 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Tracking lookup failed" },
      { status: 500 }
    );
  }
}
