"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Loader2,
  Pause,
  Play,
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export default function CommandCenterPage() {
  const { dashboard, loading, refresh, notify } = useShell();
  const [pollingVideos, setPollingVideos] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);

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
          notify("error", `${data.failed} video Reel(s) failed — check Ads & Reels.`);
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
    return (
      <div className="max-w-4xl mx-auto py-16 text-center text-xs text-zinc-500">
        Loading workspace...
      </div>
    );
  }

  const kpis = dashboard?.kpis;
  const ads = dashboard?.ads ?? [];
  const charts = dashboard?.charts ?? { timeline: [], angles: [] };
  const traces = dashboard?.recent_traces ?? [];

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-2">
      {/* Slim 4-Metric Calm Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Link
          href="/creatives"
          className="rounded-xl border border-[#22222a] bg-[#121216] px-4 py-3 hover:border-[#32323e] transition-colors"
        >
          <div className="text-[11px] text-zinc-500">Active Ads</div>
          <div className="text-lg font-semibold text-white mt-0.5 tabular-nums">
            {kpis?.active_ads ?? 0}
          </div>
        </Link>
        <Link
          href="/products"
          className="rounded-xl border border-[#22222a] bg-[#121216] px-4 py-3 hover:border-[#32323e] transition-colors"
        >
          <div className="text-[11px] text-zinc-500">Store Products</div>
          <div className="text-lg font-semibold text-white mt-0.5 tabular-nums">
            {kpis?.total_products ?? 0}
          </div>
        </Link>
        <Link
          href="/deals"
          className="rounded-xl border border-[#22222a] bg-[#121216] px-4 py-3 hover:border-[#32323e] transition-colors"
        >
          <div className="text-[11px] text-zinc-500">DM / WA Chats</div>
          <div className="text-lg font-semibold text-white mt-0.5 tabular-nums">
            {kpis?.total_conversations ?? 0}
          </div>
        </Link>
        <Link
          href="/deals"
          className="rounded-xl border border-[#22222a] bg-[#121216] px-4 py-3 hover:border-[#32323e] transition-colors"
        >
          <div className="text-[11px] text-zinc-500">Closed Revenue</div>
          <div className="text-lg font-semibold text-emerald-400 mt-0.5 tabular-nums">
            {fmtMoney(kpis?.total_revenue_cents ?? 0)}
          </div>
        </Link>
      </div>

      {/* Live Higgsfield Video Render Status (only visible while rendering) */}
      {generatingCount > 0 && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-200">
            <Loader2 className="h-4 w-4 animate-spin text-amber-400 shrink-0" />
            <span>
              <strong className="text-white">{generatingCount} video ad(s) rendering</strong> — auto-checking every 15s (safe to refresh).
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
            className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
          >
            {pollingVideos ? "Checking..." : "Check Now"}
          </button>
        </div>
      )}

      {/* Claude-style Central Command Composer */}
      <AgentMissionPanel
        initialTraces={traces}
        settings={dashboard?.settings}
        disabled={dashboard?.settings.kill_switch_active}
        onComplete={refresh}
      />

      {/* Clean Active Ads List */}
      {ads.length > 0 && (
        <div className="rounded-xl border border-[#22222a] bg-[#121216] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1f1f27]">
            <h2 className="text-xs font-medium text-zinc-300">
              Active &amp; Recent Ads ({ads.length})
            </h2>
            <Link
              href="/creatives"
              className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white"
            >
              Manage all <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-[#1d1d24]">
            {ads.slice(0, 5).map((ad) => (
              <div
                key={ad.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-zinc-100 truncate">{ad.name}</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    {fmtMoney(ad.daily_budget_cents)}/day ·{" "}
                    {ad.destination === "WHATSAPP" ? "WhatsApp" : "Instagram DM"} ·{" "}
                    <span
                      className={
                        ad.status === "ACTIVE" ? "text-emerald-400" : "text-zinc-400"
                      }
                    >
                      {ad.status}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleAd(ad.id, ad.status)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2b2b34] bg-[#17171d] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white cursor-pointer"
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
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Analytics & Charts Drawer (hidden by default for calm Claude aesthetic) */}
      <div className="rounded-xl border border-[#22222a] bg-[#111115]">
        <button
          type="button"
          onClick={() => setShowAnalytics((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {showAnalytics ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
            Analytics &amp; Performance Charts
          </span>
          <span className="text-[11px] text-zinc-500">
            Spend {fmtMoney(kpis?.total_spend_cents ?? 0)} · CTR {(kpis?.avg_ctr_pct ?? 0).toFixed(2)}%
          </span>
        </button>

        {showAnalytics && (
          <div className="border-t border-[#1f1f27] p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#22222a] bg-[#141418] p-4">
              <div className="text-xs font-medium text-zinc-300 mb-3">Spend vs. Chats</div>
              <PerformanceCurveChart data={charts.timeline} />
            </div>
            <div className="rounded-lg border border-[#22222a] bg-[#141418] p-4">
              <div className="text-xs font-medium text-zinc-300 mb-3">Winning Angles by CTR</div>
              <AnglePerformanceBars angles={charts.angles} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
