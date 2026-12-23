import { NextRequest, NextResponse } from "next/server";
import { verifyPaystackTransaction } from "@/lib/paystack";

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

    const result = await verifyPaystackTransaction({ reference, allowSimulated });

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
