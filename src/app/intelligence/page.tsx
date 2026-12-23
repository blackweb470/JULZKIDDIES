"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookMarked,
  CloudSun,
  ExternalLink,
  Eye,
  Loader2,
  Plus,
  Radar,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import type {
  CompetitorBrand,
  IntelCategory,
  IntelligenceDossier,
  IntelligenceSignal,
  PlaybookRule,
  Product,
} from "@/lib/types";

const CATEGORY_TABS: Array<{ key: "ALL" | IntelCategory; label: string }> = [
  { key: "ALL", label: "All Signals" },
  { key: "SOCIAL_TREND", label: "Social Trends" },
  { key: "COMPETITOR_AD", label: "Competitor Ads" },
  { key: "WEATHER_SEASON", label: "Weather & Season" },
  { key: "BUYER_PSYCHOLOGY", label: "Buyer Psychology" },
  { key: "ACCOUNT_MEMORY", label: "Account Memory" },
];

const SOURCE_BADGE: Record<string, string> = {
  LIVE_WEB_SEARCH: "bg-indigo-500/20 text-indigo-200 border-indigo-400/40",
  META_AD_LIBRARY: "bg-sky-500/20 text-sky-200 border-sky-400/40",
  OPEN_METEO: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
  CALENDAR: "bg-teal-500/20 text-teal-200 border-teal-400/40",
  ACCOUNT_ANALYTICS: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40",
  SIMULATED: "bg-amber-500/15 text-amber-200 border-amber-400/30",
};

export default function IntelligenceHubPage() {
  const { notify, refresh } = useShell();
  const [dossier, setDossier] = useState<IntelligenceDossier | null>(null);
  const [competitors, setCompetitors] = useState<CompetitorBrand[]>([]);
  const [rules, setRules] = useState<PlaybookRule[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [filter, setFilter] = useState<"ALL" | IntelCategory>("ALL");
  const [sweeping, setSweeping] = useState(false);
  const [generatingSigId, setGeneratingSigId] = useState<number | null>(null);

  const [compName, setCompName] = useState("");
  const [compHandle, setCompHandle] = useState("");
  const [compNotes, setCompNotes] = useState("");
  const [addingComp, setAddingComp] = useState(false);

  const loadIntel = useCallback(async () => {
    const [iRes, pRes] = await Promise.all([
      fetch("/api/intelligence", { cache: "no-store" }),
      fetch("/api/products", { cache: "no-store" }),
    ]);
    if (iRes.ok) {
      const data = await iRes.json();
      setDossier(data.latest_dossier ?? null);
      setCompetitors(data.competitors ?? []);
      setRules(data.playbook_rules ?? []);
    }
    if (pRes.ok) {
      const pData = await pRes.json();
      setProducts(pData.products ?? []);
    }
  }, []);

  useEffect(() => {
    void loadIntel();
  }, [loadIntel]);

  const handleRunSweep = async () => {
    setSweeping(true);
    try {
      const res = await fetch("/api/intelligence/sweep", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Intelligence sweep failed.");
      } else {
        notify(
          "success",
          `Compiled Dossier #${data.dossier.id} with ${data.dossier.signals.length} multi-source signals.`
        );
        await loadIntel();
        await refresh();
      }
    } finally {
      setSweeping(false);
    }
  };

  const handleAddCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName.trim()) return;
    setAddingComp(true);
    try {
      const res = await fetch("/api/intelligence/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: compName.trim(),
          ig_handle: compHandle.trim(),
          notes: compNotes.trim(),
        }),
      });
      if (res.ok) {
        setCompName("");
        setCompHandle("");
        setCompNotes("");
        notify("success", "Competitor added to watchlist.");
        await loadIntel();
      }
    } finally {
      setAddingComp(false);
    }
  };

  const handleDeleteCompetitor = async (id: number) => {
    await fetch(`/api/intelligence/competitors/${id}`, { method: "DELETE" });
    await loadIntel();
  };

  const handleTurnSignalIntoAd = async (sig: IntelligenceSignal) => {
    if (products.length === 0) {
      notify("error", "Upload a garment in Clothing Catalog first.");
      return;
    }
    setGeneratingSigId(sig.id);
    try {
      const res = await fetch("/api/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: products[0].id,
          format: "REEL_VIDEO",
          dossier_id: sig.dossier_id,
          custom_direction: `${sig.title}: ${sig.actionable_angle}`.slice(0, 380),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Could not generate creative.");
      } else {
        notify(
          "success",
          `Created UGC ad from "${sig.title}". Check UGC Studio!`
        );
        await refresh();
      }
    } finally {
      setGeneratingSigId(null);
    }
  };

  const signals = (dossier?.signals ?? []).filter((s) =>
    filter === "ALL" ? true : s.category === filter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-indigo-300 mb-1.5">
            <Radar className="h-3.5 w-3.5" />
            Multi-Source Intelligence Engine
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Intelligence Hub
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Live weather, commerce calendar, web/social trend scouting, competitor ad spying &amp; persistent brand memory.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRunSweep()}
          disabled={sweeping}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400 px-4 py-2.5 text-sm font-bold text-white hover:brightness-110 transition disabled:opacity-50 cursor-pointer shadow-lg shadow-indigo-950/50"
        >
          {sweeping ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Radar className="h-4 w-4" />
          )}
          {sweeping ? "Sweeping Sources..." : "Run Multi-Source Intel Sweep"}
        </button>
      </div>

      {/* Weather & Timing Banner */}
      {dossier && (
        <div className="flat-card rounded-2xl p-5 space-y-3 border-indigo-400/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sky-300 text-sm font-semibold">
              <CloudSun className="h-4.5 w-4.5" />
              {dossier.weather_context}
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              Dossier #{dossier.id} • {dossier.target_countries.join(", ")}
            </span>
          </div>
          <div className="text-xs text-zinc-400">{dossier.calendar_context}</div>
          <div className="rounded-xl border border-white/[0.08] bg-black/35 p-4 text-sm text-zinc-200 leading-relaxed">
            <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 block mb-1">
              Synthesized Pre-Flight Thesis
            </span>
            {dossier.synthesis_thesis}
          </div>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition cursor-pointer ${
              filter === tab.key
                ? "bg-white text-zinc-950 border-white"
                : "bg-white/[0.03] text-zinc-300 border-white/10 hover:bg-white/[0.07]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Signals Grid */}
      {signals.length === 0 ? (
        <div className="flat-card rounded-2xl p-12 text-center space-y-3">
          <Radar className="h-8 w-8 text-indigo-400/60 mx-auto" />
          <div className="text-sm font-medium text-white">
            No intelligence signals gathered yet
          </div>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Click &ldquo;Run Multi-Source Intel Sweep&rdquo; above to scan live target-market weather, social clothing trends, competitor ads, and your account performance memory.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {signals.map((sig) => (
            <div
              key={sig.id}
              className="flat-card rounded-2xl p-5 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  {sig.category.replace("_", " ")}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-mono ${
                      SOURCE_BADGE[sig.raw_source_type] ?? SOURCE_BADGE.SIMULATED
                    }`}
                  >
                    {sig.raw_source_type.replace(/_/g, " ")}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                    {Math.round(sig.confidence_score * 100)}%
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-base font-semibold text-white">
                  {sig.title}
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  {sig.summary}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] p-3 text-xs text-emerald-100 leading-relaxed">
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 block mb-0.5">
                  Recommended Angle
                </span>
                {sig.actionable_angle}
              </div>

              {sig.sources.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {sig.sources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-sky-300 hover:bg-white/[0.09]"
                    >
                      <ExternalLink className="h-2.5 w-2.5" />
                      {src.title.slice(0, 36)}
                    </a>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-2 border-t border-white/[0.06] flex justify-end">
                <button
                  type="button"
                  disabled={generatingSigId === sig.id}
                  onClick={() => void handleTurnSignalIntoAd(sig)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  {generatingSigId === sig.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Generate UGC from Signal
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Competitor Watchlist + Living Playbook */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="flat-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Eye className="h-4 w-4 text-amber-400" />
            Competitor Ad Watchlist ({competitors.length})
          </div>
          <p className="text-xs text-zinc-400">
            The Competitor Spy agent monitors these rival clothing brands via Meta Ad Library &amp; web search.
          </p>

          <form onSubmit={handleAddCompetitor} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={compName}
              onChange={(e) => setCompName(e.target.value)}
              placeholder="Brand name"
              className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-600 outline-none focus:border-amber-400/50"
            />
            <input
              value={compHandle}
              onChange={(e) => setCompHandle(e.target.value)}
              placeholder="@handle"
              className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-600 outline-none focus:border-amber-400/50"
            />
            <button
              type="submit"
              disabled={addingComp}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-300 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Rival
            </button>
            <input
              value={compNotes}
              onChange={(e) => setCompNotes(e.target.value)}
              placeholder="Optional positioning notes (e.g. oversized drops, editorial Reels)"
              className="sm:col-span-3 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-600 outline-none focus:border-amber-400/50"
            />
          </form>

          <div className="space-y-2">
            {competitors.map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.07] bg-black/30 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {c.name}
                    </span>
                    {c.ig_handle && (
                      <span className="text-[11px] font-mono text-zinc-400">
                        {c.ig_handle}
                      </span>
                    )}
                  </div>
                  {c.notes && (
                    <p className="text-[11px] text-zinc-400 mt-0.5">{c.notes}</p>
                  )}
                  <div className="text-[10px] font-mono text-zinc-500 mt-1">
                    {c.last_scanned_at
                      ? `Last scanned: ${c.last_scanned_at}`
                      : "Pending first sweep"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteCompetitor(c.id)}
                  className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flat-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <BookMarked className="h-4 w-4 text-emerald-400" />
            Living Brand Playbook ({rules.length})
          </div>
          <p className="text-xs text-zinc-400">
            Durable rules automatically learned from past ads, buyer objections, and competitor gaps. Injected into every new UGC brief.
          </p>

          {rules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-black/20 p-8 text-center text-xs text-zinc-500">
              Your playbook grows automatically after each intelligence sweep and autopilot run.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-white/[0.07] bg-black/30 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span
                      className={`font-mono px-2 py-0.5 rounded-full border ${
                        r.rule_type === "WINNING_PATTERN"
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                          : r.rule_type === "AVOID_PATTERN"
                            ? "bg-rose-500/15 text-rose-300 border-rose-400/30"
                            : "bg-indigo-500/15 text-indigo-300 border-indigo-400/30"
                      }`}
                    >
                      {r.rule_type.replace("_", " ")}
                    </span>
                    <span className="font-mono text-zinc-500">
                      {Math.round(r.confidence * 100)}% confidence
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white">{r.title}</div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    {r.evidence}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
