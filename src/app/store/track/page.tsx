"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, Search, Truck } from "lucide-react";

interface TrackResult {
  ok: boolean;
  order: {
    order_ref: string;
    status: string;
    shipping_status: string;
    carrier_name: string;
    tracking_number: string | null;
    delivery_city: string;
    delivery_state: string;
    items: Array<{ product_name: string; size: string; quantity: number }>;
    created_at: string;
  } | null;
  tracking: {
    shipment_id: string | null;
    status: string;
    events: Array<{ description: string; date: string }>;
    simulated: boolean;
  };
}

function TrackOrderInner() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQ);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runLookup = useCallback(async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`/api/store/track?q=${encodeURIComponent(clean)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not find a matching order or shipment.");
        return;
      }
      setResult(json as TrackResult);
    } catch {
      setError("Network error while tracking your shipment.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQ) {
      void runLookup(initialQ);
    }
  }, [initialQ, runLookup]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-8">
      <div className="text-center space-y-2">
        <Truck className="h-7 w-7 mx-auto text-stone-900" />
        <h1 className="text-3xl font-semibold tracking-tight text-stone-950">
          Track Your Order
        </h1>
        <p className="text-xs sm:text-sm text-stone-600 max-w-lg mx-auto">
          No sign-in required. Enter your Julz Kiddies Order Reference (<span className="font-mono">JULZ-...</span>), courier tracking number, or Terminal Africa (TShip) Shipment ID.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runLookup(query);
        }}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. JULZ-A1B2C, TRK-JULZ-..., or SH-..."
            className="w-full border border-stone-300 bg-white pl-10 pr-4 py-3 text-sm font-mono text-stone-950 focus:outline-none focus:border-stone-900"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-6 py-3 text-xs font-medium uppercase tracking-[0.1em] hover:bg-stone-800 cursor-pointer disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Track Package"}
        </button>
      </form>

      {error && (
        <div className="border border-stone-900 bg-white p-4 text-xs text-stone-900">
          {error}
        </div>
      )}

      {result && (
        <div className="border border-stone-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-5">
            <div className="space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-wider text-stone-500">
                {result.order ? "Julz Kiddies Order" : "Terminal Africa Shipment"}
              </p>
              <h2 className="text-xl font-semibold font-mono text-stone-950">
                {result.order?.order_ref || result.tracking.shipment_id || query}
              </h2>
              {result.order && (
                <p className="text-xs text-stone-600">
                  {result.order.carrier_name || "Courier pending"}
                  {result.order.delivery_state
                    ? ` · Destination: ${result.order.delivery_city ? `${result.order.delivery_city}, ` : ""}${result.order.delivery_state}`
                    : ""}
                </p>
              )}
            </div>

            <div className="flex flex-col items-end gap-1">
              <span className="font-mono text-xs font-semibold px-3 py-1 bg-stone-900 text-white uppercase">
                {result.tracking.status}
              </span>
              {result.tracking.simulated && (
                <span className="text-[10px] font-mono text-stone-400">
                  Demo / Estimated TShip status
                </span>
              )}
            </div>
          </div>

          {result.order && result.order.items.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-mono uppercase tracking-wider text-stone-500">
                Items in Parcel
              </p>
              <ul className="text-xs text-stone-700 space-y-1">
                {result.order.items.map((item, idx) => (
                  <li key={idx}>
                    {item.quantity}× {item.product_name} (Size {item.size})
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-stone-500">
              Tracking Timeline
            </p>
            {result.tracking.events.length === 0 ? (
              <p className="text-xs text-stone-500">
                No scan events reported by the carrier yet. Check back shortly!
              </p>
            ) : (
              <ol className="space-y-3 border-l border-stone-300 pl-4">
                {result.tracking.events.map((ev, i) => (
                  <li key={i} className="space-y-0.5 relative">
                    <CheckCircle2 className="h-3.5 w-3.5 text-stone-900 absolute -left-[23px] top-0.5 bg-white" />
                    <div className="text-xs font-medium text-stone-900">
                      {ev.description}
                    </div>
                    {ev.date && (
                      <div className="text-[10px] font-mono text-stone-500">
                        {ev.date}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      <div className="text-center text-xs text-stone-500">
        Have an account?{" "}
        <Link href="/store/account" className="text-stone-900 font-medium underline underline-offset-4">
          View Full Order History →
        </Link>
      </div>
    </div>
  );
}

export default function StoreTrackPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto px-4 py-20 text-center text-xs font-mono uppercase tracking-widest text-stone-400">
          Loading tracker...
        </div>
      }
    >
      <TrackOrderInner />
    </Suspense>
  );
}
