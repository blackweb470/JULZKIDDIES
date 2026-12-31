"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  Play,
  Radar,
  ShoppingBag,
} from "lucide-react";
import type { AgentRoutingConfig, AgentStepEvent, Product, SanitizedBrandSettings } from "@/lib/types";

const QUICK_MISSIONS = [
  {
    label: "Run Nigeria Season Ads",
    mode: "FULL_AUTOPILOT" as const,
    prompt: "Scan current Nigeria season & trends, create authentic Meta Muse 2 ad for WhatsApp & IG DM, critique hook, and launch",
  },
  {
    label: "Season & Trend Scan Only",
    mode: "INTEL_ONLY" as const,
    prompt: "Scout live Nigeria trends, Lagos weather, competitors, and Vault style DNA without spending ad budget",
  },
  {
    label: "Create Meta Muse 2 Reel Ad",
    mode: "FULL_AUTOPILOT" as const,
    prompt: "Create a 9:16 Meta Muse Video 2.0 Reel ad modeled on our Video Vault clips and launch to Lagos parents",
  },
];

function getNigeriaSeasonBadge() {
  const month = new Date().getMonth();
  const map: Record<number, { season: string; event: string }> = {
    0: { season: "Harmattan", event: "2nd Term Back-to-School" },
    1: { season: "Late Harmattan", event: "Everyday Restock" },
    2: { season: "Dry Season", event: "Pre-Easter Outings" },
    3: { season: "Early Rains", event: "Easter & 3rd Term Prep" },
    4: { season: "Rainy Season", event: "Children's Day (May 27)" },
    5: { season: "Peak Rains", event: "Rainy Layers & School Closing" },
    6: { season: "Peak Rains", event: "Graduation & Holiday Sets" },
    7: { season: "August Break", event: "Early Back-to-School Rush" },
    8: { season: "Late Rains", event: "Peak Back-to-School (Sept)" },
    9: { season: "Dry Transition", event: "Independence Day & Mid-Term" },
    10: { season: "Pre-Harmattan", event: "Early Festive & Value Deals" },
    11: { season: "Harmattan & Festive", event: "Christmas & Detty December" },
  };
  return map[month] ?? map[0];
}

function providerBadgeLabel(
  requested: string,
  settings?: SanitizedBrandSettings
): { label: string; active: boolean } {
  if (!settings) return { label: "AUTO", active: false };
  const has = {
    GEMINI: settings.has_gemini_key,
    CLAUDE: settings.has_anthropic_key,
    OPENAI: settings.has_openai_key,
  };
  if (requested !== "AUTO" && has[requested as keyof typeof has]) {
    return { label: requested, active: true };
  }
  if (has.CLAUDE) return { label: "CLAUDE", active: true };
  if (has.GEMINI) return { label: "GEMINI", active: true };
  if (has.OPENAI) return { label: "OPENAI", active: true };
  return { label: "SIM", active: false };
}

type StageState = "pending" | "active" | "done" | "error";

export function AgentMissionPanel({
  initialTraces,
  settings,
  disabled,
  onComplete,
}: {
  initialTraces: AgentStepEvent[];
  settings?: SanitizedBrandSettings;
  disabled?: boolean;
  onComplete: () => Promise<void>;
}) {
  const [prompt, setPrompt] = useState("");
  const [running, setRunning] = useState(false);
  const [completedOk, setCompletedOk] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [preferredFormat, setPreferredFormat] = useState<"AUTO" | "REEL_VIDEO" | "STATIC_IMAGE">("AUTO");
  const [showProductPicker, setShowProductPicker] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/products", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.products) return;
        setProducts((d.products as Product[]).filter((p) => p.status === "ACTIVE"));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const toggleProductSelection = (id: number) => {
    setSelectedProductIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };
  const [steps, setSteps] = useState<AgentStepEvent[]>(() =>
    // Any RUNNING step loaded from a previous session can no longer be running
    // (its server function already ended), so show it as stopped instead of spinning forever.
    initialTraces.slice(0, 12).map((s) =>
      s.status === "RUNNING"
        ? {
            ...s,
            status: "WARN" as const,
            detail: `Stopped before finishing (previous run timed out). Click Run Autopilot Now to retry. ${s.detail || ""}`.trim(),
          }
        : s
    )
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const seasonNow = useMemo(() => getNigeriaSeasonBadge(), []);

  const routing: AgentRoutingConfig = settings?.agent_routing ?? {
    commander: "AUTO",
    trend_scout: "AUTO",
    competitor_spy: "AUTO",
    creative_director: "AUTO",
    ad_critic: "AUTO",
    media_buyer: "AUTO",
  };

  const roster = [
    { name: "Commander", role: routing.commander },
    { name: "Season & Trends", role: routing.trend_scout },
    { name: "Competitor Spy", role: routing.competitor_spy },
    { name: "Creative Director", role: routing.creative_director },
    { name: "Ad Critic QA", role: routing.ad_critic },
    { name: "Media Buyer", role: routing.media_buyer },
  ];

  // Derive live 5-stage progress tracker from streamed agent steps
  const stages = useMemo(() => {
    const joined = steps
      .map((s) => `${s.agent_name} ${s.tool_name || ""} ${s.headline}`.toLowerCase())
      .join(" | ");

    const hasIntel = /intel|trend|weather|season|scout|pinterest|commander|delegat/.test(joined);
    const hasScript = /creative|critic|hook|brief|qa/.test(joined);
    const hasRender = /render|muse|higgsfield|veo|video|image|creative_created|generated/.test(joined) || hasScript;
    const hasLaunch = /launch|publish|meta|ad_launched|media buyer|budget|scale|pause|approv/.test(joined);
    const hasFinishedTrace =
      !running &&
      !errorMsg &&
      steps.length > 0 &&
      !steps.some((s) => s.status === "RUNNING" || s.status === "ERROR") &&
      !steps.some((s) => (s.detail || "").startsWith("Stopped before finishing")) &&
      (hasLaunch || /complete|finished|done|ready/.test(joined));
    const isAllDone = (completedOk || hasFinishedTrace) && !errorMsg;

    const resolve = (doneCond: boolean, prevDone: boolean): StageState => {
      if (errorMsg && prevDone && !doneCond) return "error";
      if (isAllDone) return "done";
      if (doneCond) return "done";
      if (running && prevDone) return "active";
      return "pending";
    };

    const s1 = resolve(hasIntel, true);
    const s2 = resolve(hasScript, s1 === "done");
    const s3 = resolve(hasRender && (hasLaunch || isAllDone), s2 === "done");
    const s4 = resolve(hasLaunch, s3 === "done");
    const s5: StageState = errorMsg
      ? "error"
      : isAllDone
        ? "done"
        : running && s4 === "done"
          ? "active"
          : "pending";

    const list = [
      { key: "season", label: "1. Season & Trends", state: s1 },
      { key: "script", label: "2. Script & Critic QA", state: s2 },
      { key: "create", label: "3. Ad / Video Created", state: s3 },
      { key: "post", label: "4. Posted & Launched", state: s4 },
      { key: "done", label: "5. Success", state: s5 },
    ];

    const doneCount = list.filter((x) => x.state === "done").length;
    const activeCount = list.some((x) => x.state === "active") ? 0.5 : 0;
    const pct = Math.min(100, Math.round(((doneCount + activeCount) / list.length) * 100));
    return { list, pct };
  }, [steps, running, completedOk, errorMsg]);

  const launchMission = async (
    mode: "INTEL_ONLY" | "FULL_AUTOPILOT",
    directive?: string
  ) => {
    if (running) return;
    setRunning(true);
    setCompletedOk(false);
    setErrorMsg(null);
    setSteps([]);

    try {
      const res = await fetch("/api/agent/mission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          mission_prompt: (directive ?? prompt).trim() || undefined,
          selected_product_ids: selectedProductIds.length > 0 ? selectedProductIds : undefined,
          preferred_format: preferredFormat !== "AUTO" ? preferredFormat : undefined,
        }),
      });

      if (!res.ok || !res.body) {
        const text = await res.text();
        setErrorMsg(text || "Could not start Autopilot mission.");
        setRunning(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let hadError = false;
      let receivedDone = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const chunk of parts) {
          const eventMatch = /^event:\s*(.+)$/m.exec(chunk);
          const dataMatch = /^data:\s*(.+)$/m.exec(chunk);
          if (!dataMatch) continue;
          const evType = eventMatch?.[1]?.trim() || "message";
          try {
            const payload = JSON.parse(dataMatch[1]);
            if (evType === "step") {
              const incoming = payload as AgentStepEvent;
              setSteps((prev) => {
                // Replace matching RUNNING step in-place when DONE/WARN/ERROR arrives
                const idx = prev.findIndex(
                  (s) =>
                    s.status === "RUNNING" &&
                    s.agent_name === incoming.agent_name &&
                    (s.tool_name || "") === (incoming.tool_name || "")
                );
                if (idx !== -1 && incoming.status !== "RUNNING") {
                  const next = [...prev];
                  next[idx] = incoming;
                  return next;
                }
                return [...prev, incoming];
              });
            } else if (evType === "done") {
              receivedDone = true;
            } else if (evType === "error") {
              hadError = true;
              setErrorMsg(payload.error || "Mission failed.");
            }
          } catch {
            // ignore chunk parse error
          }
        }
      }

      if (!hadError && receivedDone) {
        setCompletedOk(true);
      } else if (!hadError && !receivedDone) {
        setErrorMsg("Mission stream ended early — check Data & Logs or retry.");
      }
      await onComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flat-card p-5 space-y-4">
      {/* Header + Active Nigeria Season Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-white">
              Autopilot Agent Bot &amp; Season Tracker
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-mono text-emerald-300">
              <CalendarDays className="h-3 w-3" />
              NG Season: {seasonNow.season} · {seasonNow.event}
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            Hit <strong className="text-zinc-300">Run Autopilot Now</strong> to watch your agents scan Nigeria trends, write &amp; critique ads, render videos, and post live step-by-step.
          </p>
        </div>
        <span
          className={`font-mono text-[10px] px-2.5 py-1 rounded border ${
            running
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : completedOk
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-[#27272f] bg-[#16161b] text-zinc-400"
          }`}
        >
          {running ? `RUNNING · ${stages.pct}%` : completedOk ? "MISSION SUCCESSFUL" : "READY"}
        </span>
      </div>

      {/* Live 5-Stage Progress Pipeline */}
      <div className="flat-surface p-3.5 space-y-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono uppercase tracking-wider text-zinc-400">
            Live Ad Creation &amp; Posting Progress
          </span>
          <span className="font-mono text-emerald-400">{stages.pct}%</span>
        </div>
        <div className="h-1.5 w-full bg-[#1a1a22] rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              errorMsg ? "bg-rose-500" : "bg-emerald-500"
            }`}
            style={{ width: `${stages.pct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {stages.list.map((st) => (
            <div
              key={st.key}
              className={`rounded-md border px-2.5 py-2 flex items-center gap-1.5 text-[11px] ${
                st.state === "done"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : st.state === "active"
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                    : st.state === "error"
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                      : "border-[#24242c] bg-[#111115] text-zinc-500"
              }`}
            >
              {st.state === "done" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : st.state === "active" ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-300" />
              ) : st.state === "error" ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              ) : (
                <Circle className="h-3 w-3 shrink-0 text-zinc-600" />
              )}
              <span className="truncate font-medium">{st.label}</span>
            </div>
          ))}
        </div>

        {completedOk && !running && !errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#222228] text-xs">
            <span className="text-emerald-300 font-medium">
              Autopilot cycle finished! Your ads &amp; posts are ready to inspect.
            </span>
            <div className="flex items-center gap-2">
              <Link
                href="/creatives"
                className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
              >
                View Created Ads →
              </Link>
              <Link
                href="/content"
                className="rounded border border-[#2c2c35] bg-[#16161b] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-[#1f1f27]"
              >
                View Posts &amp; Reels →
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Specialist Roster Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {roster.map((agent) => {
          const p = providerBadgeLabel(agent.role, settings);
          return (
            <div
              key={agent.name}
              className="flat-surface px-2.5 py-2 flex flex-col gap-1"
            >
              <div className="text-[11px] font-medium text-zinc-200 truncate">
                {agent.name}
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[9px] text-zinc-500">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    p.active ? "bg-emerald-500" : "bg-zinc-600"
                  }`}
                />
                {p.label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Store Product Picker (select 1-4 exact items to market, or leave empty for Auto-Pick) */}
      {products.length > 0 && (
        <div className="rounded-xl border border-[#24242d] bg-[#101014] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowProductPicker((v) => !v)}
              className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 hover:text-white cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-emerald-400" />
              <span>
                Select Store Products to Market{" "}
                <span className="text-zinc-500 font-normal">
                  ({selectedProductIds.length === 0
                    ? "Auto-Pick 4 diverse items"
                    : `${selectedProductIds.length}/4 selected`})
                </span>
              </span>
            </button>
            <div className="flex items-center gap-1.5">
              {(["AUTO", "REEL_VIDEO", "STATIC_IMAGE"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={running}
                  onClick={() => setPreferredFormat(fmt)}
                  className={`rounded px-2 py-0.5 text-[10px] font-mono border cursor-pointer transition-colors ${
                    preferredFormat === fmt
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                      : "border-[#27272f] bg-[#16161b] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {fmt === "AUTO" ? "Auto Format" : fmt === "REEL_VIDEO" ? "Video Reel" : "Photo Ad"}
                </button>
              ))}
              {selectedProductIds.length > 0 && (
                <button
                  type="button"
                  disabled={running}
                  onClick={() => setSelectedProductIds([])}
                  className="rounded px-2 py-0.5 text-[10px] font-mono text-zinc-400 hover:text-white border border-[#27272f] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {showProductPicker && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-48 overflow-y-auto pr-1">
              {products.map((p) => {
                const isSelected = selectedProductIds.includes(p.id);
                const imgSrc = p.image_path
                  ? `/api/media/${p.image_path.replace(/^\/+/, "")}`
                  : null;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={running}
                    onClick={() => toggleProductSelection(p.id)}
                    className={`group relative flex items-center gap-2 rounded-lg border p-1.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-[#23232b] bg-[#15151a] hover:border-[#343440]"
                    }`}
                  >
                    <div className="h-10 w-10 shrink-0 rounded bg-[#0c0c10] overflow-hidden border border-[#25252e] flex items-center justify-center">
                      {imgSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imgSrc}
                          alt={p.name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <ShoppingBag className="h-4 w-4 text-zinc-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium text-zinc-100 truncate">
                        {p.name}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">
                        {p.price_display}
                      </div>
                    </div>
                    {isSelected && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Command Input + Run Autopilot Button */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void launchMission("FULL_AUTOPILOT");
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={running || disabled}
          placeholder="Optional instruction... e.g. 'Promote kids party outfits to Lagos mums on WhatsApp & IG DM'"
          className="flat-input flex-1 px-3.5 py-2 text-sm placeholder:text-zinc-600"
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={running || disabled}
            onClick={() => void launchMission("INTEL_ONLY")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#16161b] px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-[#1e1e26] disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Radar className="h-3.5 w-3.5" />
            Season Scan
          </button>
          <button
            type="submit"
            disabled={running || disabled}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {running ? "Autopilot Running..." : "Run Autopilot Now"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_MISSIONS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={running || disabled}
            onClick={() => {
              setPrompt(q.prompt);
              void launchMission(q.mode, q.prompt);
            }}
            className="rounded-md border border-[#27272f] bg-[#141418] px-2.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-100 hover:border-[#3a3a46] disabled:opacity-40 cursor-pointer"
          >
            {q.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Live Step-by-Step Bot Activity Trace */}
      <div className="divide-y divide-[#1e1e25] border border-[#222228] rounded-lg bg-[#0b0b0e] max-h-[340px] overflow-y-auto">
        {steps.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-zinc-500">
            Click <strong className="text-zinc-300">Run Autopilot Now</strong> above to watch every step live — season scan, ad creation, posting, and completion.
          </div>
        ) : (
          steps.map((step, idx) => (
            <div key={`${step.id ?? idx}-${idx}`} className="px-3.5 py-2.5 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {step.delegated_by && (
                    <>
                      <span className="text-zinc-500">{step.delegated_by}</span>
                      <ArrowRight className="h-3 w-3 text-zinc-600" />
                    </>
                  )}
                  <span className="font-semibold text-white">
                    {step.agent_name}
                  </span>
                  {step.llm_provider && (
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded border border-[#2b2b34] bg-[#16161b] text-zinc-300">
                      {step.llm_provider}
                    </span>
                  )}
                  {step.tool_name && (
                    <span className="font-mono text-[10px] text-zinc-500">
                      {step.tool_name}
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-zinc-500">
                  {step.status === "RUNNING" ? (
                    <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
                  ) : step.status === "DONE" ? (
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 text-amber-400" />
                  )}
                  {step.status}
                </span>
              </div>
              <div className="text-xs text-zinc-200">{step.headline}</div>
              <div className="text-[11px] text-zinc-500 leading-relaxed">
                {step.detail}
              </div>
              {step.citations && step.citations.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {step.citations.slice(0, 4).map((c) => (
                    <a
                      key={c.uri}
                      href={c.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] text-zinc-400 hover:text-emerald-400 underline underline-offset-2"
                    >
                      <ExternalLink className="h-2.5 w-2.5" />
                      {c.title.slice(0, 28)}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
