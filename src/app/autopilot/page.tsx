"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BrainCircuit, ChevronDown, ChevronRight, Loader2, Save, ShieldCheck } from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import type { AutopilotRun } from "@/lib/types";

function actionColor(type: string) {
  switch (type) {
    case "SCALE_WINNER":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    case "PAUSE_LOSER":
    case "KILL_SWITCH":
      return "bg-rose-500/15 text-rose-300 border-rose-500/30";
    case "GUARDRAIL_BLOCK":
      return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    case "GENERATE_ITERATION":
    case "LAUNCH_AD":
      return "bg-sky-500/15 text-sky-300 border-sky-500/30";
    default:
      return "bg-zinc-800 text-zinc-300 border-zinc-700";
  }
}

export default function AutopilotPage() {
  const { dashboard, notify, refresh } = useShell();
  const [runs, setRuns] = useState<AutopilotRun[]>([]);
  const [expandedRun, setExpandedRun] = useState<number | null>(null);
  const [expandedPayload, setExpandedPayload] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [maxDaily, setMaxDaily] = useState("50");
  const [maxAdset, setMaxAdset] = useState("20");
  const [testBudget, setTestBudget] = useState("10");
  const [scaleStep, setScaleStep] = useState("20");
  const [minSpend, setMinSpend] = useState("8");
  const [targetCpa, setTargetCpa] = useState("3");
  const [maxCpa, setMaxCpa] = useState("6");
  const [minCtr, setMinCtr] = useState("1.0");
  const [maxActive, setMaxActive] = useState("6");
  const [intervalMin, setIntervalMin] = useState("360");

  useEffect(() => {
    const s = dashboard?.settings;
    if (!s) return;
    setMaxDaily(String(s.max_daily_budget_cents / 100));
    setMaxAdset(String(s.max_adset_daily_budget_cents / 100));
    setTestBudget(String(s.initial_test_budget_cents / 100));
    setScaleStep(String(s.max_scale_step_pct));
    setMinSpend(String(s.min_spend_before_decision_cents / 100));
    setTargetCpa(String(s.target_cpa_cents / 100));
    setMaxCpa(String(s.max_cpa_cents / 100));
    setMinCtr(String(s.min_ctr_pct));
    setMaxActive(String(s.max_active_ads));
    setIntervalMin(String(s.autopilot_interval_minutes));
  }, [dashboard?.settings]);

  const loadRuns = useCallback(async () => {
    const res = await fetch("/api/autopilot", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const list = (data.runs ?? []) as AutopilotRun[];
      setRuns(list);
      if (list.length > 0 && expandedRun === null) {
        setExpandedRun(list[0].id);
      }
    }
  }, [expandedRun]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns, dashboard?.latest_run?.id]);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          max_daily_budget_cents: Math.round(Number(maxDaily) * 100),
          max_adset_daily_budget_cents: Math.round(Number(maxAdset) * 100),
          initial_test_budget_cents: Math.round(Number(testBudget) * 100),
          max_scale_step_pct: Math.round(Number(scaleStep)),
          min_spend_before_decision_cents: Math.round(Number(minSpend) * 100),
          target_cpa_cents: Math.round(Number(targetCpa) * 100),
          max_cpa_cents: Math.round(Number(maxCpa) * 100),
          min_ctr_pct: Number(minCtr),
          max_active_ads: Math.round(Number(maxActive)),
          autopilot_interval_minutes: Math.round(Number(intervalMin)),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Failed to save guardrails.");
      } else {
        notify("success", "Spend guardrails & optimization rules saved.");
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Autopilot Brain &amp; Spend Guardrails
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Hard limits enforced in code before every launch or budget scale, plus full multi-agent trace history.
        </p>
      </div>

      {/* Rules Form */}
      <form
        onSubmit={handleSaveRules}
        className="flat-card rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Hard Budget Caps &amp; Optimization Thresholds
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { label: "Hard Daily Cap (₦)", val: maxDaily, set: setMaxDaily, step: "100" },
            { label: "Max Per Ad Set (₦)", val: maxAdset, set: setMaxAdset, step: "100" },
            { label: "Initial Test Budget (₦)", val: testBudget, set: setTestBudget, step: "100" },
            { label: "Max Scale Step (%)", val: scaleStep, set: setScaleStep, step: "1" },
            { label: "Max Active Ads", val: maxActive, set: setMaxActive, step: "1" },
            { label: "Min Spend Before Kill (₦)", val: minSpend, set: setMinSpend, step: "100" },
            { label: "Target Cost/Chat (₦)", val: targetCpa, set: setTargetCpa, step: "50" },
            { label: "Max Cost/Chat (₦)", val: maxCpa, set: setMaxCpa, step: "50" },
            { label: "Min CTR (%)", val: minCtr, set: setMinCtr, step: "0.1" },
            { label: "Cycle Interval (min)", val: intervalMin, set: setIntervalMin, step: "5" },
          ].map((f) => (
            <div key={f.label}>
              <label className="block text-[11px] text-zinc-400 mb-1">
                {f.label}
              </label>
              <input
                type="number"
                step={f.step}
                value={f.val}
                onChange={(e) => f.set(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white tabular-nums outline-none focus:border-emerald-500"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Guardrails
          </button>
        </div>
      </form>

      {/* Run History */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <BrainCircuit className="h-4 w-4 text-sky-400" />
          Autonomous Cycle History ({runs.length})
        </div>

        {runs.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#111114] p-10 text-center text-sm text-zinc-500">
            No autopilot runs recorded yet. Click &ldquo;Run Cycle Now&rdquo; in the top bar to execute your first closed-loop optimization.
          </div>
        ) : (
          runs.map((run) => {
            const isOpen = expandedRun === run.id;
            return (
              <div
                key={run.id}
                className="flat-card rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedRun(isOpen ? null : run.id)}
                  className="w-full flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-zinc-900/50 transition text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-zinc-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white text-sm">
                          Run #{run.id}
                        </span>
                        <span className="rounded-full border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                          {run.mode}
                        </span>
                        <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-400">
                          {run.trigger}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                            run.status === "COMPLETED"
                              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                              : run.status === "FAILED"
                                ? "border-rose-500/30 bg-rose-500/15 text-rose-300"
                                : "border-amber-500/30 bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {run.status}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-400 mt-1 truncate">
                        {run.summary}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
                    {run.started_at}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-zinc-800 p-5 space-y-4 bg-zinc-950/40">
                    {run.strategist_memo && (
                      <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                        <div className="text-[11px] font-mono font-semibold text-emerald-400 uppercase tracking-wider mb-1">
                          Strategist Memo &amp; Pre-Flight Thesis
                        </div>
                        <p className="text-sm text-zinc-200 leading-relaxed">
                          {run.strategist_memo}
                        </p>
                      </div>
                    )}

                    {run.traces && run.traces.length > 0 && (
                      <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.04] p-4 space-y-2">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-300 font-semibold">
                          Multi-Agent Reasoning Trace ({run.traces.length} steps)
                        </div>
                        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                          {run.traces.map((t, ti) => (
                            <div
                              key={`${t.id ?? ti}-${ti}`}
                              className="text-[11px] rounded-lg border border-white/[0.06] bg-black/35 px-3 py-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-white">
                                  {t.agent_name}
                                </span>
                                <span className="font-mono text-[10px] text-zinc-500">
                                  {t.tool_name || t.status}
                                </span>
                              </div>
                              <div className="text-zinc-300 mt-0.5">{t.headline}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      {(run.actions ?? []).map((act) => (
                        <div
                          key={act.id}
                          className="rounded-xl border border-zinc-800 bg-[#111114] p-3.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${actionColor(act.action_type)}`}
                            >
                              {act.action_type}
                            </span>
                            {act.payload_json && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPayload(
                                    expandedPayload === act.id ? null : act.id
                                  )
                                }
                                className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                              >
                                {expandedPayload === act.id
                                  ? "Hide Meta payload"
                                  : "Inspect API payload"}
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            {act.reasoning}
                          </p>
                          {expandedPayload === act.id && act.payload_json && (
                            <pre className="rounded-lg bg-black/70 border border-zinc-800 p-3 text-[11px] text-zinc-300 overflow-x-auto max-h-72">
                              {JSON.stringify(JSON.parse(act.payload_json), null, 2)}
                            </pre>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
