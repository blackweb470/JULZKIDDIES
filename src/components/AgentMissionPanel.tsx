"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Loader2,
  Plus,
  Radar,
  ShoppingBag,
  X,
} from "lucide-react";
import type { AgentStepEvent, Product, SanitizedBrandSettings } from "@/lib/types";

const STARTER_PROMPTS = [
  {
    label: "Create this week's kids' collection video ad",
    mode: "FULL_AUTOPILOT" as const,
    prompt: "Create a commercial 9:16 children's fashion video ad using our store items for Instagram DM & WhatsApp",
  },
  {
    label: "Check live ad performance & Nigeria trends",
    mode: "INTEL_ONLY" as const,
    prompt: "Scan current Nigeria kids' fashion trends, weather, and live ad performance without creating a new ad",
  },
  {
    label: "Promote girls' & boys' denim to Lagos parents",
    mode: "FULL_AUTOPILOT" as const,
    prompt: "Promote our kids' denim jeans to Lagos parents with upfront age range, exact Naira price, and DM/WhatsApp CTA",
  },
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getNigeriaSeasonShort() {
  const month = new Date().getMonth();
  const map: Record<number, string> = {
    0: "Harmattan · 2nd Term Back-to-School",
    1: "Late Harmattan · Everyday Restock",
    2: "Dry Season · Pre-Easter Outings",
    3: "Early Rains · Easter & 3rd Term",
    4: "Rainy Season · Children's Day",
    5: "Peak Rains · School Closing",
    6: "Peak Rains · Graduation & Holidays",
    7: "August Break · Back-to-School Rush",
    8: "Late Rains · Peak Back-to-School",
    9: "Dry Transition · Independence & Mid-Term",
    10: "Pre-Harmattan · Early Festive Deals",
    11: "Harmattan · Christmas & Festive Season",
  };
  return map[month] ?? map[0];
}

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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chatReply, setChatReply] = useState<{ question: string; answer: string } | null>(null);
  const [steps, setSteps] = useState<AgentStepEvent[]>(() =>
    initialTraces.slice(0, 12).map((s) =>
      s.status === "RUNNING"
        ? {
            ...s,
            status: "WARN" as const,
            detail: `Stopped before finishing. ${s.detail || ""}`.trim(),
          }
        : s
    )
  );

  const greeting = useMemo(() => getGreeting(), []);
  const seasonLabel = useMemo(() => getNigeriaSeasonShort(), []);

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

  const selectedProducts = useMemo(
    () =>
      selectedProductIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [selectedProductIds, products]
  );

  const toggleProductSelection = (id: number) => {
    setSelectedProductIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const isCreationIntent = (text: string) => {
    const t = text.trim().toLowerCase();
    if (!t) return true; // empty click on Run = run Autopilot
    if (selectedProductIds.length > 0) return true; // user picked products to market
    if (preferredFormat !== "AUTO") return true; // user explicitly chose Video Reel / Photo Ad
    return /\b(create|make|generate|launch|publish|promote|build|new ad|new video|new reel|run autopilot|run ads|start ad)\b/.test(
      t
    );
  };

  const askAssistant = async (question: string) => {
    if (running) return;
    setRunning(true);
    setErrorMsg(null);
    setCompletedOk(false);
    setPickerOpen(false);
    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not answer right now.");
      } else {
        setChatReply({ question, answer: data.reply || "Done." });
        setPrompt("");
      }
      await onComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error.");
    } finally {
      setRunning(false);
    }
  };

  const launchMission = async (
    mode: "INTEL_ONLY" | "FULL_AUTOPILOT",
    directive?: string
  ) => {
    if (running || disabled) return;
    const text = (directive ?? prompt).trim();

    // Claude-like behavior: questions & status checks answer directly WITHOUT creating videos/ads!
    if (mode === "FULL_AUTOPILOT" && !directive && text && !isCreationIntent(text)) {
      await askAssistant(text);
      return;
    }

    setRunning(true);
    setCompletedOk(false);
    setErrorMsg(null);
    setChatReply(null);
    setPickerOpen(false);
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
        setErrorMsg(text || "Could not start Autopilot.");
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
            // ignore partial JSON chunk
          }
        }
      }

      if (!hadError && receivedDone) {
        setCompletedOk(true);
        setPrompt("");
      } else if (!hadError && !receivedDone) {
        setErrorMsg("Run ended early — retry or check Ads & Reels.");
      }
      await onComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error.");
    } finally {
      setRunning(false);
    }
  };

  const latestStep = steps.length > 0 ? steps[steps.length - 1] : null;
  const cycleFormat = () => {
    setPreferredFormat((prev) =>
      prev === "AUTO" ? "REEL_VIDEO" : prev === "REEL_VIDEO" ? "STATIC_IMAGE" : "AUTO"
    );
  };

  return (
    <div className="space-y-4">
      {/* Calm Claude-style Greeting */}
      <div className="text-center space-y-1.5 pt-2 pb-1">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-zinc-100">
          {greeting}, {settings?.brand_name || "Julz Kiddies"}
        </h1>
        <p className="text-xs text-zinc-500">
          {seasonLabel} · 1 ad/week cap active · Daily Meta insights &amp; DMs running
        </p>
      </div>

      {/* Centered Claude-style Prompt Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void launchMission("FULL_AUTOPILOT");
        }}
        className="rounded-2xl border border-[#2b2b34] bg-[#141418] shadow-sm transition-colors focus-within:border-[#3e3e4b]"
      >
        {/* Attached store product pills */}
        {selectedProducts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3">
            {selectedProducts.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 pl-1.5 pr-2 py-0.5 text-[11px] text-emerald-200"
              >
                {p.image_path && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/media/${p.image_path.replace(/^\/+/, "")}`}
                    alt={p.name}
                    className="h-4 w-4 rounded-full object-cover"
                  />
                )}
                <span className="max-w-[140px] truncate">{p.name}</span>
                <button
                  type="button"
                  onClick={() => toggleProductSelection(p.id)}
                  className="text-emerald-300/70 hover:text-white cursor-pointer"
                  aria-label={`Remove ${p.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Main Input */}
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void launchMission("FULL_AUTOPILOT");
            }
          }}
          disabled={running || disabled}
          placeholder="How can I help market Julz Kiddies today? (Press Enter to run)"
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none disabled:opacity-50"
        />

        {/* Bottom Composer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={running || products.length === 0}
              onClick={() => setPickerOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                pickerOpen || selectedProductIds.length > 0
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-[#282832] bg-[#1a1a20] text-zinc-300 hover:text-white hover:border-[#363643]"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              {selectedProductIds.length > 0
                ? `${selectedProductIds.length} product${selectedProductIds.length > 1 ? "s" : ""}`
                : "Pick products"}
            </button>

            <button
              type="button"
              disabled={running}
              onClick={cycleFormat}
              className="rounded-lg border border-[#282832] bg-[#1a1a20] px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white hover:border-[#363643] cursor-pointer disabled:opacity-40"
              title="Click to switch format"
            >
              {preferredFormat === "AUTO"
                ? "Format: Auto"
                : preferredFormat === "REEL_VIDEO"
                  ? "Format: Video Reel"
                  : "Format: Photo Ad"}
            </button>

            <button
              type="button"
              disabled={running || disabled}
              onClick={() => void launchMission("INTEL_ONLY")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#282832] bg-[#1a1a20] px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-100 hover:border-[#363643] cursor-pointer disabled:opacity-40"
            >
              <Radar className="h-3.5 w-3.5" />
              Scan only
            </button>
          </div>

          <button
            type="submit"
            disabled={running || disabled}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer transition-colors"
          >
            {running ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running...
              </>
            ) : (
              <>
                Run
                <ArrowUp className="h-3.5 w-3.5 stroke-[2.5]" />
              </>
            )}
          </button>
        </div>

        {/* Collapsible Store Product Picker Popover (hidden until user clicks "+ Pick products") */}
        {pickerOpen && products.length > 0 && (
          <div className="border-t border-[#24242d] bg-[#101014] px-3.5 py-3 rounded-b-2xl space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Select up to 4 store items (leave empty for Auto-Pick)</span>
              <div className="flex items-center gap-2">
                {selectedProductIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedProductIds([])}
                    className="text-zinc-400 hover:text-white cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
              {products.map((p) => {
                const isSelected = selectedProductIds.includes(p.id);
                const imgSrc = p.image_path
                  ? `/api/media/${p.image_path.replace(/^\/+/, "")}`
                  : null;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProductSelection(p.id)}
                    className={`relative flex items-center gap-2 rounded-lg border p-1.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-[#23232b] bg-[#15151a] hover:border-[#343440]"
                    }`}
                  >
                    <div className="h-9 w-9 shrink-0 rounded bg-[#0c0c10] overflow-hidden border border-[#25252e] flex items-center justify-center">
                      {imgSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imgSrc}
                          alt={p.name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <ShoppingBag className="h-3.5 w-3.5 text-zinc-600" />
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
          </div>
        )}
      </form>

      {/* 3 Calm Starter Prompt Chips (Claude-style) */}
      {!running && !completedOk && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {STARTER_PROMPTS.map((q) => (
            <button
              key={q.label}
              type="button"
              disabled={running || disabled}
              onClick={() => void launchMission(q.mode, q.prompt)}
              className="rounded-full border border-[#26262f] bg-[#121216] px-3.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-100 hover:border-[#3a3a46] transition-colors cursor-pointer disabled:opacity-40"
            >
              {q.label}
            </button>
          ))}
        </div>
      )}

      {/* Error Message */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Claude-style Direct Q&A Answer Card (read-only — never creates videos/ads) */}
      {chatReply && (
        <div className="rounded-2xl border border-[#282832] bg-[#141418] p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
            <span className="truncate">You asked: &ldquo;{chatReply.question}&rdquo;</span>
            <button
              type="button"
              onClick={() => setChatReply(null)}
              className="text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
              aria-label="Dismiss reply"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="text-sm text-zinc-100 leading-relaxed whitespace-pre-wrap">
            {chatReply.answer}
          </div>
        </div>
      )}

      {/* Claude-style Collapsible "Thinking / Steps" Card */}
      {(running || completedOk || steps.length > 0) && (
        <div className="rounded-xl border border-[#24242d] bg-[#111115] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <button
              type="button"
              onClick={() => setStepsOpen((v) => !v)}
              className="inline-flex items-center gap-2 text-xs text-zinc-300 hover:text-white cursor-pointer"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              ) : errorMsg ? (
                <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span className="font-medium">
                {running
                  ? latestStep?.headline || "Working on your request..."
                  : completedOk
                    ? "Done — ready to review"
                    : latestStep?.headline || `Last activity (${steps.length} steps)`}
              </span>
              <span className="text-zinc-500 inline-flex items-center gap-0.5 text-[11px]">
                {steps.length > 0 ? `(${steps.length} steps)` : ""}
                {stepsOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </span>
            </button>

            {completedOk && !running && !errorMsg && (
              <div className="flex items-center gap-2">
                <Link
                  href="/creatives"
                  className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  Open Ads &amp; Reels →
                </Link>
                <Link
                  href="/approvals"
                  className="rounded-lg border border-[#2c2c35] bg-[#16161b] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-[#1f1f27]"
                >
                  Approvals →
                </Link>
              </div>
            )}
          </div>

          {stepsOpen && steps.length > 0 && (
            <div className="border-t border-[#202028] px-4 py-3 space-y-2.5 max-h-72 overflow-y-auto">
              {steps.map((step, idx) => (
                <div
                  key={`${step.id ?? idx}-${step.timestamp}`}
                  className="flex items-start gap-2.5 text-xs"
                >
                  <span className="mt-0.5 shrink-0">
                    {step.status === "RUNNING" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                    ) : step.status === "ERROR" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                    ) : step.status === "WARN" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-zinc-200 font-medium">
                      <span className="text-zinc-500 font-normal mr-1.5">
                        {step.agent_name}
                      </span>
                      {step.headline}
                    </div>
                    {step.detail && (
                      <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">
                        {step.detail}
                      </p>
                    )}
                    {step.citations && step.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {step.citations.slice(0, 3).map((c, i) => (
                          <a
                            key={i}
                            href={c.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[#2a2a33] bg-[#16161c] px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-white"
                          >
                            {c.title.slice(0, 32)}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
