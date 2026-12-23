import { NextRequest, NextResponse } from "next/server";
import { findStoreOrderByPaystackRef, findStoreOrderByRefOrTracking } from "@/lib/db";
import { markOrderPaidAndBookPickup } from "@/lib/fulfillment";
import { getPaystackCredentials, verifyPaystackWebhookSignature } from "@/lib/paystack";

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
      const order =
        findStoreOrderByPaystackRef(ref) ??
        (event.data.metadata?.order_ref
          ? findStoreOrderByRefOrTracking(event.data.metadata.order_ref)
          : null);

      if (order && Number(event.data.amount || 0) >= order.total_cents) {
        await markOrderPaidAndBookPickup({
          orderId: order.id,
          paymentNote: `Paystack Webhook charge.success (${ref})`,
          paymentReference: ref,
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
