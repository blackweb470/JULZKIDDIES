"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Flame,
  Loader2,
  MessageCircle,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import type { GrowthAnalyticsPayload } from "@/lib/types";

function fmtMoney(cents: number, currency = "NGN") {
  const sym = currency === "NGN" ? "₦" : "$";
  const sign = cents < 0 ? "-" : "";
  return `${sign}${sym}${(Math.abs(cents) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function GrowthAnalyticsPage() {
  const { notify } = useShell();
  const [data, setData] = useState<GrowthAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [miningVoc, setMiningVoc] = useState(false);
  const [recoveringId, setRecoveringId] = useState<number | null>(null);
  const [copiedFeed, setCopiedFeed] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/analytics/growth", { cache: "no-store" });
      if (res.ok) {
        setData((await res.json()) as GrowthAnalyticsPayload);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMineVoc = async () => {
    setMiningVoc(true);
    try {
      const res = await fetch("/api/analytics/mine-voc", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "VoC mining failed.");
      } else {
        notify(
          "success",
          `Mined ${json.insights?.length ?? 0} VoC themes (${json.provider}/${json.model}). Injected into Creative Director.`
        );
        await load();
      }
    } finally {
      setMiningVoc(false);
    }
  };

  const handleRecoverCart = async (cartId: number) => {
    setRecoveringId(cartId);
    try {
      const res = await fetch(`/api/analytics/abandoned-carts/${cartId}/recover`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Recovery failed.");
      } else {
        notify("success", json.message || "Recovery triggered.");
        if (!json.sent_via_api && json.whatsapp_url) {
          window.open(json.whatsapp_url, "_blank", "noopener,noreferrer");
        }
        await load();
      }
    } finally {
      setRecoveringId(null);
    }
  };

  const handleCopyFeed = async (path: string, key: string) => {
    const full = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedFeed(key);
      notify("success", "Copied Meta Product Catalog Feed URL.");
      setTimeout(() => setCopiedFeed(null), 1800);
    } catch {
      notify("info", full);
    }
  };

  if (loading && !data) {
    return <div className="text-xs font-mono text-zinc-500">Loading Growth &amp; Profit Intelligence...</div>;
  }

  if (!data) {
    return <div className="text-xs text-rose-400">Could not load growth analytics.</div>;
  }

  const cur = data.currency || "NGN";
  const ue = data.unit_economics;
  const f = data.funnel;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Growth, Profit &amp; Creative Intelligence
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            True Contribution Margin (COGS + Fees) • Hook/Hold/Frequency Diagnostics • Full-Funnel CAPI • Abandoned Carts • LTV Retention • Claude VoC Miner
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleMineVoc()}
            disabled={miningVoc}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-50"
          >
            {miningVoc ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Mine VoC Objections (Claude)
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272f] bg-[#141418] px-3 py-2 text-xs text-zinc-200 hover:bg-[#1c1c24] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* 1. True Profit & Unit Economics */}
      <div className="flat-card grid grid-cols-2 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-[#222228]">
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Gross Revenue</div>
          <div className="text-lg font-bold text-white mt-1 tabular-nums">
            {fmtMoney(ue.gross_revenue_cents, cur)}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Paid store + DM orders</div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Total COGS</div>
          <div className="text-lg font-bold text-zinc-200 mt-1 tabular-nums">
            {fmtMoney(ue.total_cogs_cents, cur)}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">Product cost basis</div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Ad Spend + Fees</div>
          <div className="text-lg font-bold text-amber-300 mt-1 tabular-nums">
            {fmtMoney(ue.total_ad_spend_cents + ue.total_payment_fees_cents, cur)}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            Paystack: {fmtMoney(ue.total_payment_fees_cents, cur)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Contribution Net Profit</div>
          <div
            className={`text-lg font-bold mt-1 tabular-nums ${
              ue.net_profit_cents >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {fmtMoney(ue.net_profit_cents, cur)}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">{ue.profit_margin_pct}% net margin</div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Blended MER / Break-Even</div>
          <div className="text-lg font-bold text-white mt-1 tabular-nums">
            {ue.blended_mer ? `${ue.blended_mer}x` : "—"}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            Break-even ROAS: {ue.break_even_roas ? `${ue.break_even_roas}x` : "—"}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">CAPI EMQ Readiness</div>
          <div className="text-lg font-bold text-emerald-400 mt-1 tabular-nums">
            {f.emq_readiness_score} / 10
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">{f.capi_events_sent} CAPI event(s) sent</div>
        </div>
      </div>

      {/* 2. Creative Video Diagnostics (Hook Rate, Hold Rate, Frequency) */}
      <div className="flat-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Flame className="h-4 w-4 text-emerald-400" />
              Creative Video Diagnostics (Hook Rate, Hold Rate &amp; Fatigue)
            </h2>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              2026 DTC Benchmarks: Hook Rate (3s Views ÷ Impr) ≥ 30% • Hold Rate (ThruPlay ÷ 3s Views) ≥ 15% • Frequency &lt; 2.8
            </p>
          </div>
        </div>
        {data.creative_diagnostics.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No ads synced yet. Launch a creative and run an Autopilot sync to populate Hook Rate, Hold Rate, and Frequency.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#222228] text-[10px] font-mono uppercase text-zinc-500">
                <tr>
                  <th className="py-2 pr-3">Ad / Product</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 px-2">Impr.</th>
                  <th className="py-2 px-2">Freq.</th>
                  <th className="py-2 px-2">Hook %</th>
                  <th className="py-2 px-2">Hold %</th>
                  <th className="py-2 px-2">Out. CTR</th>
                  <th className="py-2 px-2">ROAS</th>
                  <th className="py-2 pl-2">AI Diagnosis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1e24]">
                {data.creative_diagnostics.map((row) => (
                  <tr key={row.ad_id} className="text-zinc-300">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-white">{row.name}</div>
                      <div className="text-[10px] text-zinc-500">
                        {row.product_name} • {row.format}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[10px]">{row.status}</td>
                    <td className="py-2.5 px-2 tabular-nums">{row.impressions.toLocaleString()}</td>
                    <td
                      className={`py-2.5 px-2 tabular-nums font-mono ${
                        row.frequency >= 2.8 ? "text-rose-400 font-semibold" : "text-zinc-300"
                      }`}
                    >
                      {row.frequency.toFixed(2)}
                    </td>
                    <td
                      className={`py-2.5 px-2 tabular-nums font-mono ${
                        row.hook_rate_pct >= 30
                          ? "text-emerald-400"
                          : row.hook_rate_pct > 0
                            ? "text-amber-300"
                            : "text-zinc-500"
                      }`}
                    >
                      {row.hook_rate_pct > 0 ? `${row.hook_rate_pct}%` : "—"}
                    </td>
                    <td
                      className={`py-2.5 px-2 tabular-nums font-mono ${
                        row.hold_rate_pct >= 15
                          ? "text-emerald-400"
                          : row.hold_rate_pct > 0
                            ? "text-amber-300"
                            : "text-zinc-500"
                      }`}
                    >
                      {row.hold_rate_pct > 0 ? `${row.hold_rate_pct}%` : "—"}
                    </td>
                    <td className="py-2.5 px-2 tabular-nums">{row.outbound_ctr}%</td>
                    <td className="py-2.5 px-2 tabular-nums font-mono">
                      {row.roas !== null ? `${row.roas}x` : "—"}
                    </td>
                    <td className="py-2.5 pl-2">
                      <span className="rounded border border-[#2b2b34] bg-[#16161b] px-2 py-0.5 text-[10px] font-mono text-zinc-200">
                        {row.diagnosis}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. Storefront Funnel, UTM Attribution & Meta Product Catalog Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="flat-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            Storefront Funnel &amp; UTM Attribution
          </h2>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="flat-surface p-3">
              <div className="text-[10px] font-mono text-zinc-500">ViewContent</div>
              <div className="text-lg font-bold text-white mt-0.5">{f.view_content}</div>
            </div>
            <div className="flat-surface p-3">
              <div className="text-[10px] font-mono text-zinc-500">AddToCart</div>
              <div className="text-lg font-bold text-white mt-0.5">{f.add_to_cart}</div>
              <div className="text-[10px] text-emerald-400">{f.atc_rate_pct}%</div>
            </div>
            <div className="flat-surface p-3">
              <div className="text-[10px] font-mono text-zinc-500">Checkout</div>
              <div className="text-lg font-bold text-white mt-0.5">{f.initiate_checkout}</div>
              <div className="text-[10px] text-emerald-400">{f.checkout_rate_pct}%</div>
            </div>
            <div className="flat-surface p-3">
              <div className="text-[10px] font-mono text-zinc-500">Paid Orders</div>
              <div className="text-lg font-bold text-emerald-400 mt-0.5">{f.purchases}</div>
              <div className="text-[10px] text-emerald-400">{f.purchase_rate_pct}%</div>
            </div>
          </div>

          {f.utm_breakdown.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase text-zinc-500">
                Top UTM / Attribution Channels
              </div>
              <div className="divide-y divide-[#1e1e24] text-xs">
                {f.utm_breakdown.slice(0, 6).map((u, i) => (
                  <div key={i} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-zinc-200 truncate">
                      {u.source} / {u.campaign}
                    </span>
                    <span className="text-zinc-400 shrink-0 tabular-nums">
                      {u.events} ev · {u.orders} ord ·{" "}
                      <strong className="text-emerald-400">{fmtMoney(u.revenue_cents, cur)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Meta Product Catalog Feed */}
          <div className="border-t border-[#222228] pt-3 space-y-2">
            <div className="text-[11px] font-semibold text-white">
              Meta Commerce Manager Product Catalog Feed (DPA / Advantage+ Shopping)
            </div>
            <p className="text-[11px] text-zinc-500">
              Paste this live feed URL into Meta Commerce Manager → Catalog → Data Sources → Scheduled Feed.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyFeed(data.catalog_feed_xml_path, "xml")}
                className="inline-flex items-center gap-1.5 rounded border border-[#2c2c35] bg-[#16161b] px-3 py-1.5 text-[11px] font-mono text-zinc-200 hover:bg-[#202028] cursor-pointer"
              >
                {copiedFeed === "xml" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                Copy XML Feed URL
              </button>
              <button
                type="button"
                onClick={() => void handleCopyFeed(data.catalog_feed_csv_path, "csv")}
                className="inline-flex items-center gap-1.5 rounded border border-[#2c2c35] bg-[#16161b] px-3 py-1.5 text-[11px] font-mono text-zinc-200 hover:bg-[#202028] cursor-pointer"
              >
                {copiedFeed === "csv" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                Copy CSV Feed URL
              </button>
            </div>
          </div>
        </div>

        {/* 4. Abandoned Carts + 1-Click WhatsApp Recovery */}
        <div className="flat-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-amber-300" />
              Abandoned Cart Recovery
            </h2>
            <span className="text-[11px] font-mono text-amber-300">
              {data.abandoned_carts.open_count} open ({fmtMoney(data.abandoned_carts.recoverable_cents, cur)}) •{" "}
              {data.abandoned_carts.recovered_count} recovered
            </span>
          </div>
          {data.abandoned_carts.items.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No abandoned carts captured yet. Whenever a shopper enters their phone or email at checkout and drops off, they appear here for instant WhatsApp recovery.
            </p>
          ) : (
            <div className="divide-y divide-[#1e1e24] max-h-72 overflow-y-auto">
              {data.abandoned_carts.items.map((cart) => (
                <div key={cart.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-white truncate">
                      {cart.customer_name || "Guest Shopper"}{" "}
                      <span className="text-zinc-500 font-mono text-[10px]">
                        {cart.customer_phone || cart.customer_email}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {cart.items.map((i) => `${i.quantity}x ${i.product_name} (${i.size})`).join(", ")} •{" "}
                      <span className="font-mono text-zinc-200">{fmtMoney(cart.subtotal_cents, cur)}</span>
                    </div>
                  </div>
                  {cart.status === "RECOVERED" ? (
                    <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-mono text-emerald-400 shrink-0">
                      RECOVERED ({cart.recovered_order_ref})
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={recoveringId === cart.id}
                      onClick={() => void handleRecoverCart(cart.id)}
                      className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {recoveringId === cart.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <MessageCircle className="h-3 w-3" />
                      )}
                      {cart.recovery_sent_at ? "Re-send WA" : "Recover WA"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. Repeat Buyers, LTV & Kid Size-Up Retention + SKU Margins */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="flat-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Repeat Buyers, LTV &amp; Kid Size-Up Retention
            </h2>
            <span className="text-[11px] font-mono text-emerald-400">
              {data.retention.repeat_rate_pct}% repeat • LTV {fmtMoney(data.retention.avg_ltv_cents, cur)}
            </span>
          </div>
          {data.retention.size_up_opportunities.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Once paid orders arrive, Julz Kiddies automatically maps each child&apos;s ordered age-size to their next size up with 1-click WhatsApp outreach.
            </p>
          ) : (
            <div className="divide-y divide-[#1e1e24] max-h-64 overflow-y-auto text-xs">
              {data.retention.size_up_opportunities.map((opp, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-white truncate">
                      {opp.customer_name}{" "}
                      <span className="text-[10px] font-mono text-zinc-500">
                        ({opp.days_since_order}d ago)
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      Bought {opp.last_product} ({opp.last_size}) → Offer{" "}
                      <span className="text-emerald-400 font-semibold">{opp.next_size}</span>
                    </div>
                  </div>
                  <a
                    href={opp.whatsapp_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 shrink-0"
                  >
                    <MessageCircle className="h-3 w-3" /> Send Size-Up
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Per-SKU Profit Margins */}
        <div className="flat-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">
            SKU Gross Margins (COGS vs. Price)
          </h2>
          {ue.sku_margins.length === 0 ? (
            <p className="text-xs text-zinc-500">Add products in Catalog with COGS to see SKU margins.</p>
          ) : (
            <div className="divide-y divide-[#1e1e24] max-h-64 overflow-y-auto text-xs">
              {ue.sku_margins.slice(0, 10).map((sku) => (
                <div key={sku.product_id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-white truncate">
                      {sku.name}{" "}
                      {!sku.in_stock && (
                        <span className="text-[10px] font-mono text-rose-400">[OUT OF STOCK]</span>
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-500 font-mono">
                      Sell {fmtMoney(sku.price_cents, cur)} · COGS {fmtMoney(sku.cost_cents, cur)} · BE ROAS{" "}
                      {sku.break_even_roas ? `${sku.break_even_roas}x` : "—"} · {sku.units_sold} sold
                    </div>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold ${
                      sku.margin_pct >= 50
                        ? "text-emerald-400"
                        : sku.margin_pct >= 30
                          ? "text-amber-300"
                          : "text-rose-400"
                    }`}
                  >
                    {sku.margin_pct}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 6. Voice-of-Customer (VoC) Insights + Post-Purchase Survey + Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 flat-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Mined Voice-of-Customer (VoC) Objections &amp; Ad Hooks
            </h2>
            <span className="text-[10px] font-mono text-zinc-500">Auto-fed to Creative Director</span>
          </div>
          {data.voc.insights.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Click &ldquo;Mine VoC Objections (Claude)&rdquo; above to extract real parent objections and hooks from your DMs, reviews, and surveys.
            </p>
          ) : (
            <div className="space-y-3">
              {data.voc.insights.map((v) => (
                <div key={v.id} className="flat-surface p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{v.theme}</span>
                    <span className="text-[10px] font-mono uppercase text-zinc-500">
                      {v.source_type} · {v.frequency_count}x
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 italic">&ldquo;{v.customer_quote}&rdquo;</p>
                  <p className="text-[11px] text-emerald-400">Hook: {v.recommended_hook}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          {/* Post-Purchase Survey */}
          <div className="flat-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Post-Purchase Attribution Survey
            </h2>
            {data.voc.survey_breakdown.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No survey responses yet. Shoppers see the 1-question &ldquo;How did you hear about us?&rdquo; prompt right after checkout.
              </p>
            ) : (
              <div className="space-y-2">
                {data.voc.survey_breakdown.map((s) => (
                  <div key={s.source} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-200">{s.source}</span>
                      <span className="font-mono text-zinc-400">
                        {s.count} ({s.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#1c1c22] rounded overflow-hidden">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${Math.min(100, s.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Latest Parent Reviews */}
          <div className="flat-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Latest Parent Reviews</h2>
              {data.voc.reviews.length > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-300">
                  <Star className="h-3 w-3 fill-amber-300" /> {data.voc.avg_rating}/5
                </span>
              )}
            </div>
            {data.voc.reviews.length === 0 ? (
              <p className="text-xs text-zinc-500">No storefront reviews submitted yet.</p>
            ) : (
              <div className="divide-y divide-[#1e1e24] max-h-52 overflow-y-auto text-xs">
                {data.voc.reviews.slice(0, 6).map((r) => (
                  <div key={r.id} className="py-2 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white">
                        {r.customer_name} {r.verified_purchase ? "✓" : ""}
                      </span>
                      <span className="font-mono text-amber-300 text-[10px]">
                        {"★".repeat(r.rating)}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 line-clamp-2">{r.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
