"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CloudSun,
  Loader2,
  Pause,
  Play,
  Radar,
} from "lucide-react";
import { AgentMissionPanel } from "@/components/AgentMissionPanel";
import {
  AnglePerformanceBars,
  PerformanceCurveChart,
} from "@/components/Charts";
import { useShell } from "@/components/ShellProvider";

function fmtMoney(cents: number | null | undefined, currency = "NGN") {
  if (cents === null || cents === undefined) return "—";
  const sym = currency === "USD" ? "$" : "₦";
  return `${sym}${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CommandCenterPage() {
  const { dashboard, loading, refresh, notify } = useShell();
  const [pollingVideos, setPollingVideos] = useState(false);

  const generatingCount = dashboard?.kpis?.generating_creatives ?? 0;

  useEffect(() => {
    if (generatingCount === 0) return;
    let active = true;
    const checkNow = async () => {
      try {
        setPollingVideos(true);
        const res = await fetch("/api/creatives/poll", { method: "POST" });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (data.completed > 0) {
          notify("success", `${data.completed} video Reel(s) finished rendering & saved!`);
          await refresh();
        } else if (data.failed > 0) {
          notify("error", `${data.failed} video Reel(s) failed — check Creatives.`);
          await refresh();
        }
      } catch {
        // retry on next interval
      } finally {
        if (active) setPollingVideos(false);
      }
    };
    const timer = setInterval(() => {
      void checkNow();
    }, 15_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [generatingCount, notify, refresh]);

  const handleToggleAd = async (adId: number, currentStatus: string) => {
    const nextStatus = currentStatus === "ACTIVE" ? "PAUSED" : "ACTIVE";
    const res = await fetch(`/api/ads/${adId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("error", data.error || "Could not update ad.");
    } else {
      notify("info", `Ad #${adId} is now ${nextStatus}.`);
    }
    await refresh();
  };

  if (loading && !dashboard) {
    return <div className="text-xs text-zinc-500 font-mono">Loading Starex OS...</div>;
  }

  const kpis = dashboard?.kpis;
  const spend = dashboard?.spend;
  const ads = dashboard?.ads ?? [];
  const dossier = dashboard?.latest_dossier;
  const charts = dashboard?.charts ?? { timeline: [], angles: [] };
  const traces = dashboard?.recent_traces ?? [];

  return (
    <div className="space-y-5">
      {/* Flat Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {dashboard?.settings.brand_name || "Starex"}
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            Multi-agent autonomous marketing OS • Claude + Higgsfield AI (Primary) • Gemini Fallback
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/growth"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
          >
            Growth &amp; Profit {kpis?.blended_mer ? `(${kpis.blended_mer}x MER)` : ""}
          </Link>
          <Link
            href="/moodboard"
            className="rounded-lg border border-[#27272f] bg-[#141418] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#1b1b22]"
          >
            Pinterest Moodboard ({kpis?.reference_samples ?? 0})
          </Link>
          <Link
            href="/settings"
            className="rounded-lg border border-[#27272f] bg-[#141418] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#1b1b22]"
          >
            Configure Brains
          </Link>
        </div>
      </div>

      {/* Async Video Render Tracker (zero Vercel timeout limit) */}
      {generatingCount > 0 && (
        <div className="flat-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-amber-500/35 bg-amber-500/5">
          <div className="flex items-center gap-2.5 text-xs text-amber-200">
            <Loader2 className="h-4 w-4 animate-spin text-amber-400 shrink-0" />
            <span>
              <strong className="text-white">{generatingCount} Video Reel(s) rendering on Higgsfield</strong>{" "}
              — auto-checking every 15s (works even if rendering takes 10–20+ min, zero server timeout).
            </span>
          </div>
          <button
            disabled={pollingVideos}
            onClick={async () => {
              setPollingVideos(true);
              try {
                const res = await fetch("/api/creatives/poll", { method: "POST" });
                const data = await res.json().catch(() => ({}));
                if (data.completed > 0) {
                  notify("success", `${data.completed} video Reel(s) finished!`);
                } else {
                  notify("info", `Still rendering (${data.pending ?? generatingCount} in progress)...`);
                }
                await refresh();
              } finally {
                setPollingVideos(false);
              }
            }}
            className="rounded-md border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
          >
            {pollingVideos ? "Checking..." : "Check Status Now"}
          </button>
        </div>
      )}

      {/* Empty Catalog Onboarding */}
      {kpis && kpis.total_products === 0 && (
        <div className="flat-card px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-emerald-500/30">
          <div className="text-xs text-zinc-300">
            <span className="font-semibold text-white">Start here:</span> Upload a clothing garment, then dispatch your agents to scout Pinterest styles, critique hooks, and launch ads in safe Simulation Mode.
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            Upload Garment <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Flat Segmented KPI Strip */}
      <div className="flat-card grid grid-cols-2 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-[#222228]">
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Closed Revenue</div>
          <div className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">
            {fmtMoney(kpis?.total_revenue_cents ?? 0)}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            {kpis?.total_orders ?? 0} order(s)
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Net Profit / MER</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {kpis?.blended_mer ? `${kpis.blended_mer}x` : kpis?.blended_roas ? `${kpis.blended_roas.toFixed(2)}x` : "—"}
          </div>
          <Link href="/growth" className="text-[10px] text-emerald-400 hover:underline">
            {kpis?.avg_hook_rate_pct ? `Hook ${kpis.avg_hook_rate_pct}%` : "Profit & CAPI →"}
          </Link>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Total Spend</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {fmtMoney(kpis?.total_spend_cents ?? 0)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">DM / WA Chats</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {kpis?.total_conversations ?? 0}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-zinc-500">Avg CTR</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {(kpis?.avg_ctr_pct ?? 0).toFixed(2)}%
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between text-[11px] text-zinc-500">
            <span>Daily Cap</span>
            <span className="font-mono text-zinc-300">
              {spend?.utilization_pct ?? 0}%
            </span>
          </div>
          <div className="text-sm font-mono text-white mt-1 tabular-nums">
            {fmtMoney(spend?.committed_daily_budget_cents ?? 0)} /{" "}
            {fmtMoney(spend?.max_daily_budget_cents ?? 5000)}
          </div>
          <div className="h-1.5 w-full bg-[#1d1d24] rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all"
              style={{ width: `${spend?.utilization_pct ?? 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Multi-Agent Delegation Console */}
      <AgentMissionPanel
        initialTraces={traces}
        settings={dashboard?.settings}
        disabled={dashboard?.settings.kill_switch_active}
        onComplete={refresh}
      />

      {/* Charts + Latest Intel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="flat-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Spend vs. Chats</h2>
            <span className="font-mono text-[10px] text-zinc-500">TIMELINE</span>
          </div>
          <PerformanceCurveChart data={charts.timeline} />
        </div>

        <div className="flat-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Winning Angles</h2>
            <span className="font-mono text-[10px] text-zinc-500">BY CTR</span>
          </div>
          <AnglePerformanceBars angles={charts.angles} />
        </div>

        <div className="flat-card p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white inline-flex items-center gap-1.5">
              <Radar className="h-4 w-4 text-emerald-400" />
              Pre-Flight Intel
            </h2>
            <Link
              href="/intelligence"
              className="text-[11px] text-zinc-400 hover:text-white"
            >
              View all →
            </Link>
          </div>
          {dossier ? (
            <>
              <div className="flat-surface p-2.5 text-[11px] text-zinc-300 flex items-center gap-2">
                <CloudSun className="h-4 w-4 text-zinc-400 shrink-0" />
                <span className="truncate">{dossier.weather_context}</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed line-clamp-4">
                {dossier.synthesis_thesis}
              </p>
              <div className="mt-auto text-[11px] font-mono text-zinc-500">
                Dossier #{dossier.id} • {dossier.signals.length} signals
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 border border-dashed border-[#27272f] rounded-lg p-4">
              Run Intel Sweep to collect live context.
            </div>
          )}
        </div>
      </div>

      {/* Ads Table */}
      <div className="flat-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#222228]">
          <h2 className="text-sm font-semibold text-white">
            Campaign Ads ({ads.length})
          </h2>
          <Link href="/creatives" className="text-xs text-zinc-400 hover:text-white">
            UGC Studio →
          </Link>
        </div>
        {ads.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            No ads launched yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0d0d10] text-zinc-500 uppercase tracking-wider text-[10px] font-mono border-b border-[#222228]">
                <tr>
                  <th className="px-5 py-2.5">Creative</th>
                  <th className="px-3 py-2.5">Format</th>
                  <th className="px-3 py-2.5">Dest</th>
                  <th className="px-3 py-2.5 text-right">Budget/d</th>
                  <th className="px-3 py-2.5 text-right">Spend</th>
                  <th className="px-3 py-2.5 text-right">Chats</th>
                  <th className="px-3 py-2.5 text-right">ROAS</th>
                  <th className="px-3 py-2.5 text-right">CTR</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c1c22]">
                {ads.map((ad) => {
                  const ins = ad.latest_insight;
                  return (
                    <tr key={ad.id} className="hover:bg-[#15151a]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          {ad.creative_image_path && (
                            <img
                              src={`/api/media/${ad.creative_image_path}`}
                              alt={ad.name}
                              className="h-9 w-9 rounded object-cover border border-[#27272f] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-white truncate">
                              {ad.product_name}
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate">
                              {ad.creative_angle}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[10px] text-zinc-300">
                        {ad.format === "REEL_VIDEO" ? "REEL" : "PHOTO"}
                      </td>
                      <td className="px-3 py-3 text-zinc-400">
                        {ad.destination === "WHATSAPP" ? "WhatsApp" : "IG DM"}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-white">
                        {fmtMoney(ad.daily_budget_cents)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-400">
                        {fmtMoney(ins?.spend_cents ?? 0)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-emerald-400 font-semibold">
                        {ins?.conversations_started ?? 0}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-200 font-mono">
                        {ad.roas ? `${ad.roas.toFixed(2)}x` : "—"}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-300">
                        {(ins?.ctr ?? 0).toFixed(2)}%
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                            ad.status === "ACTIVE"
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                              : ad.status === "KILLED"
                                ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                                : "border-[#2c2c35] bg-[#16161b] text-zinc-400"
                          }`}
                        >
                          {ad.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleToggleAd(ad.id, ad.status)}
                          className="inline-flex items-center gap-1 rounded border border-[#2c2c35] bg-[#16161b] px-2 py-1 text-[11px] text-zinc-200 hover:bg-[#1f1f27] cursor-pointer"
                        >
                          {ad.status === "ACTIVE" ? (
                            <>
                              <Pause className="h-3 w-3" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3" /> Resume
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
