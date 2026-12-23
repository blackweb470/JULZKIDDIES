"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, Truck, XCircle } from "lucide-react";
import { PostPurchaseSurvey } from "@/components/PostPurchaseSurvey";
import { formatStoreMoney, useStoreCart } from "@/components/StoreCartProvider";

interface VerifyResponse {
  ok: boolean;
  simulated?: boolean;
  already_paid?: boolean;
  message?: string;
  error?: string;
  order?: {
    order_ref: string;
    status: string;
    shipping_status: string;
    carrier_name: string;
    tracking_number: string | null;
    total_cents: number;
    paystack_reference: string | null;
  };
}

function PaystackCallbackInner() {
  const sp = useSearchParams();
  const { store } = useStoreCart();
  const currency = store?.brand?.currency || "NGN";
  const reference = sp.get("reference") || sp.get("trxref") || "";
  const simulated = sp.get("simulated") === "1";

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<VerifyResponse | null>(null);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!reference) {
        setData({ ok: false, error: "Missing payment reference." });
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(
          `/api/store/paystack/verify?reference=${encodeURIComponent(reference)}${simulated ? "&simulated=1" : ""}`,
          { cache: "no-store" }
        );
        const json = (await res.json()) as VerifyResponse;
        if (active) setData(json);
      } catch {
        if (active) setData({ ok: false, error: "Could not verify payment right now." });
      } finally {
        if (active) setLoading(false);
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [reference, simulated]);

  return (
    <div className="max-w-xl mx-auto px-4 py-16">
      <div className="border border-stone-200 bg-white p-8 text-center space-y-5">
        {loading ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin mx-auto text-stone-900" />
            <h1 className="text-lg font-semibold text-stone-950">Verifying your Paystack payment...</h1>
            <p className="text-xs text-stone-500 font-mono">Reference: {reference}</p>
          </>
        ) : data?.ok && data.order ? (
          <>
            <CheckCircle2 className="h-10 w-10 mx-auto text-stone-900" />
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold text-stone-950">Payment Confirmed</h1>
              <p className="text-xs text-stone-600">{data.message}</p>
              {data.simulated && (
                <p className="text-[10px] font-mono text-stone-400">
                  Simulated Paystack check (add your live key in Admin → Connections)
                </p>
              )}
            </div>

            <div className="border border-stone-200 bg-[#faf8f5] p-4 text-left space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">Order Ref</span>
                <span className="font-mono font-semibold text-stone-950">{data.order.order_ref}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Amount Paid</span>
                <span className="font-mono font-semibold text-stone-950">
                  {formatStoreMoney(data.order.total_cents, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Delivery Status</span>
                <span className="font-mono text-stone-900">{data.order.shipping_status}</span>
              </div>
              {data.order.tracking_number && (
                <div className="flex justify-between">
                  <span className="text-stone-500">Tracking Number</span>
                  <span className="font-mono font-semibold text-stone-950">
                    {data.order.tracking_number}
                  </span>
                </div>
              )}
            </div>

            <PostPurchaseSurvey orderRef={data.order.order_ref} />

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
              <Link
                href={`/store/track?q=${encodeURIComponent(data.order.tracking_number || data.order.order_ref)}`}
                className="inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-5 py-3 text-xs font-medium uppercase tracking-[0.08em]"
              >
                <Truck className="h-3.5 w-3.5" /> Track Package
              </Link>
              <Link
                href="/store/shop"
                className="inline-flex items-center justify-center border border-stone-300 px-5 py-3 text-xs font-medium uppercase tracking-[0.08em] text-stone-900"
              >
                Continue Shopping
              </Link>
            </div>
          </>
        ) : (
          <>
            <XCircle className="h-10 w-10 mx-auto text-stone-900" />
            <h1 className="text-xl font-semibold text-stone-950">Verification Issue</h1>
            <p className="text-xs text-stone-600">{data?.error || "We could not confirm this payment."}</p>
            <Link
              href="/store/track"
              className="inline-flex items-center justify-center bg-stone-900 text-white px-5 py-2.5 text-xs uppercase tracking-[0.08em]"
            >
              Check Order Status
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function PaystackCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-xl mx-auto px-4 py-20 text-center text-xs font-mono uppercase text-stone-400">
          Loading payment confirmation...
        </div>
      }
    >
      <PaystackCallbackInner />
    </Suspense>
  );
}
