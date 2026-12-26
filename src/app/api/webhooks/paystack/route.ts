import { NextRequest, NextResponse } from "next/server";
import { findStoreOrderByPaystackRef, findStoreOrderByRefOrTracking } from "@/lib/db";
import { markOrderPaidAndBookPickup } from "@/lib/fulfillment";
import { getPaystackCredentials, verifyPaystackWebhookSignature } from "@/lib/paystack";
import {
  hydrateOrdersFromSupabase,
  updateStoreOrderInSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("x-paystack-signature") ||
      req.headers.get("paystack-signature");

    const { secretKey } = getPaystackCredentials();
    if (!secretKey) {
      return NextResponse.json(
        { error: "Paystack secret key is not configured on this server." },
        { status: 401 }
      );
    }

    if (!verifyPaystackWebhookSignature(rawBody, signature, secretKey)) {
      return NextResponse.json(
        { error: "Invalid Paystack webhook signature." },
        { status: 401 }
      );
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      data?: {
        reference?: string;
        amount?: number;
        status?: string;
        metadata?: { order_ref?: string };
      };
    };

    if (event.event === "charge.success" && event.data?.reference) {
      const ref = event.data.reference;
      await hydrateOrdersFromSupabase(true);
      const order =
        findStoreOrderByPaystackRef(ref) ??
        (event.data.metadata?.order_ref
          ? findStoreOrderByRefOrTracking(event.data.metadata.order_ref)
          : null);

      if (order && Number(event.data.amount || 0) >= order.total_cents) {
        const result = await markOrderPaidAndBookPickup({
          orderId: order.id,
          paymentNote: `Paystack Webhook charge.success (${ref})`,
          paymentReference: ref,
        });
        await updateStoreOrderInSupabase(order.order_ref, {
          status: result.order.status,
          paid_at: result.order.paid_at ?? new Date().toISOString(),
          paystack_reference: ref,
          shipping_status: result.order.shipping_status,
          tracking_number: result.order.tracking_number ?? null,
          tship_shipment_id: result.order.tship_shipment_id ?? null,
        });
      }
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook processing error" },
      { status: 400 }
    );
  }
}
