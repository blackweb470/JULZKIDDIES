import { NextRequest, NextResponse } from "next/server";
import { verifyPaystackTransaction } from "@/lib/paystack";
import {
  hydrateOrdersFromSupabase,
  updateStoreOrderInSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const reference = (
      req.nextUrl.searchParams.get("reference") ||
      req.nextUrl.searchParams.get("trxref") ||
      ""
    ).trim();
    const allowSimulated = req.nextUrl.searchParams.get("simulated") === "1";

    if (!reference) {
      return NextResponse.json(
        { ok: false, error: "Payment reference is required." },
        { status: 400 }
      );
    }

    await hydrateOrdersFromSupabase(true);
    const result = await verifyPaystackTransaction({ reference, allowSimulated });
    await updateStoreOrderInSupabase(result.order.order_ref, {
      status: result.order.status,
      paid_at: result.order.paid_at ?? new Date().toISOString(),
      paystack_reference: result.order.paystack_reference ?? reference,
      shipping_status: result.order.shipping_status,
      tracking_number: result.order.tracking_number ?? null,
      tship_shipment_id: result.order.tship_shipment_id ?? null,
    });

    // Return safe order summary (never expose sensitive internal keys)
    return NextResponse.json({
      ok: result.ok,
      already_paid: result.already_paid,
      simulated: result.simulated,
      message: result.message,
      order: {
        order_ref: result.order.order_ref,
        status: result.order.status,
        shipping_status: result.order.shipping_status,
        carrier_name: result.order.carrier_name,
        tracking_number: result.order.tracking_number,
        total_cents: result.order.total_cents,
        paystack_reference: result.order.paystack_reference,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Paystack verify failed" },
      { status: 400 }
    );
  }
}
