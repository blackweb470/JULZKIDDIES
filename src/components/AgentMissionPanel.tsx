"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Radar,
  Send,
} from "lucide-react";
import type { AgentRoutingConfig, AgentStepEvent, SanitizedBrandSettings } from "@/lib/types";

const QUICK_MISSIONS = [
  {
    label: "Full Delegation Cycle",
    mode: "FULL_AUTOPILOT" as const,
    prompt: "Dispatch all agents, gather intel + Pinterest DNA, debate via Ad Critic, produce and launch challenger ad",
  },
  {
    label: "Intel + Pinterest Sweep",
    mode: "INTEL_ONLY" as const,
    prompt: "Scout live trends, weather, competitors, and Pinterest UGC samples without spending budget",
  },
  {
    label: "Force Higgsfield Render",
    mode: "FULL_AUTOPILOT" as const,
    prompt: "Use Higgsfield AI for this cycle's UGC creative conditioned on our top Pinterest moodboard sample",
  },
];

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
  if (has.OPENAI) return { label: "OPENAI", active: true };
  if (has.GEMINI) return { label: "GEMINI", active: true };
  return { label: "SIM", active: false };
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
  const [steps, setSteps] = useState<AgentStepEvent[]>(initialTraces.slice(0, 10));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    { name: "Trend & Pinterest", role: routing.trend_scout },
    { name: "Competitor Spy", role: routing.competitor_spy },
    { name: "Creative Director", role: routing.creative_director },
    { name: "Ad Critic", role: routing.ad_critic },
    { name: "Media Buyer", role: routing.media_buyer },
  ];

  const launchMission = async (
    mode: "INTEL_ONLY" | "FULL_AUTOPILOT",
    directive?: string
  ) => {
    if (running) return;
    setRunning(true);
    setErrorMsg(null);
    setSteps([]);

    try {
      const res = await fetch("/api/agent/mission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          mission_prompt: (directive ?? prompt).trim() || undefined,
        }),
      });

      if (!res.ok || !res.body) {
        const text = await res.text();
        setErrorMsg(text || "Could not start mission.");
        setRunning(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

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
              setSteps((prev) => [...prev, payload as AgentStepEvent]);
            } else if (evType === "error") {
              setErrorMsg(payload.error || "Mission failed.");
            }
          } catch {
            // ignore chunk parse error
          }
        }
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Multi-Agent Delegation Console
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Commander dispatches specialist AI brains, runs Critic QA debate, pulls Pinterest DNA &amp; renders media.
          </p>
        </div>
        <span
          className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
            running
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-[#27272f] bg-[#16161b] text-zinc-400"
          }`}
        >
          {running ? "EXECUTING" : "IDLE"}
        </span>
      </div>

      {/* Flat Specialist Roster Strip */}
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

      {/* Command Input */}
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
          placeholder="Instruct Commander... e.g. 'Scout Pinterest streetwear mirror fits, critique hooks, launch via Nano Banana 3'"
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
            Intel Sweep
          </button>
          <button
            type="submit"
            disabled={running || disabled}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {running ? "Running" : "Dispatch Agents"}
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

      {/* Flat Delegation Tree Trace */}
      <div className="divide-y divide-[#1e1e25] border border-[#222228] rounded-lg bg-[#0b0b0e] max-h-[340px] overflow-y-auto">
        {steps.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-zinc-500">
            No delegation trace yet. Dispatch agents above to stream live multi-model reasoning.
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
