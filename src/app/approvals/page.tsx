"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Play,
  Radar,
  ShieldCheck,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import {
  SEASON_TAG_OPTIONS,
  type ActiveSeasonBanner,
  type ApprovalQueueItem,
  type Product,
  type SeasonTag,
} from "@/lib/types";

interface Recommendation {
  product: Product;
  score: number;
  reasons: string[];
  recommended_format: "STATIC_IMAGE" | "REEL_VIDEO";
  suggested_hook: string;
}

export default function ApprovalsPage() {
  const { dashboard, notify, refresh } = useShell();
  const s = dashboard?.settings;

  const [season, setSeason] = useState<ActiveSeasonBanner | null>(null);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [items, setItems] = useState<ApprovalQueueItem[]>([]);
  const [seasonOverride, setSeasonOverride] = useState<string>("");
  const [scanning, setScanning] = useState(false);
  const [running, setRunning] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);
  const [rejectNotes, setRejectNotes] = useState<Record<number, string>>({});

  const loadAll = useCallback(async (override?: string) => {
    setScanning(true);
    try {
      const qs = override ? `?season=${encodeURIComponent(override)}` : "";
      const [scanRes, appRes] = await Promise.all([
        fetch(`/api/merchandiser/scan${qs}`, { cache: "no-store" }),
        fetch("/api/approvals", { cache: "no-store" }),
      ]);
      if (scanRes.ok) {
        const sj = await scanRes.json();
        setSeason(sj.season ?? null);
        setRecs(sj.recommendations ?? []);
      }
      if (appRes.ok) {
        const aj = await appRes.json();
        setItems(aj.items ?? []);
      }
    } finally {
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(seasonOverride || undefined);
  }, [loadAll, seasonOverride]);

  const setOperationMode = async (mode: "AUTOPILOT" | "APPROVAL") => {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation_mode: mode,
        require_ad_approval: mode === "APPROVAL",
      }),
    });
    if (res.ok) {
      notify(
        "success",
        mode === "AUTOPILOT"
          ? "FULL AUTOPILOT active — campaigns & posts run automatically under caps."
          : "HUMAN APPROVAL active — AI stages drafts here for 1-click review."
      );
      await refresh();
    }
  };

  const toggleAdApprovalOnly = async () => {
    const next = !(s?.require_ad_approval ?? true);
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ require_ad_approval: next }),
    });
    if (res.ok) {
      notify("info", `Require approval before pushing ads: ${next ? "ON" : "OFF"}`);
      await refresh();
    }
  };

  const runCampaign = async (productId?: number) => {
    setRunning(true);
    try {
      const res = await fetch("/api/merchandiser/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: productId,
          season_override: (seasonOverride || undefined) as SeasonTag | undefined,
          include_organic: true,
          include_paid_ad: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Seasonal run failed.");
      } else {
        const msg =
          json.staged?.length > 0
            ? `Staged ${json.staged.length} campaign item(s) for your approval.`
            : json.executed?.length > 0
              ? json.executed.join(" • ")
              : "Seasonal scan completed.";
        notify("success", msg);
        await loadAll(seasonOverride || undefined);
        await refresh();
      }
    } finally {
      setRunning(false);
    }
  };

  const handleApprove = async (id: number) => {
    setActingId(id);
    try {
      const res = await fetch(`/api/approvals/${id}/approve`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Approve failed.");
      } else {
        notify("success", json.result_message || "Approved & pushed live!");
        await loadAll(seasonOverride || undefined);
        await refresh();
      }
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (id: number) => {
    setActingId(id);
    try {
      const res = await fetch(`/api/approvals/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectNotes[id] || "Not a fit for this week" }),
      });
      if (res.ok) {
        notify("info", "Rejected & saved to Julz Kiddies project memory.");
        await loadAll(seasonOverride || undefined);
        await refresh();
      }
    } finally {
      setActingId(null);
    }
  };

  const pending = items.filter((i) => i.status === "PENDING");
  const history = items.filter((i) => i.status !== "PENDING");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Approvals &amp; Seasonal Merchandiser
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Switch anytime between full autonomous autopilot and human-in-the-loop approval for Instagram, Facebook, and Meta Ads.
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={() => void runCampaign()}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
        >
          {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          Scan &amp; Create Seasonal Campaign
        </button>
      </div>

      {/* Operation Mode Switcher */}
      <div className="flat-card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void setOperationMode("AUTOPILOT")}
            className={`rounded-lg border p-4 text-left cursor-pointer transition-colors ${
              s?.operation_mode === "AUTOPILOT"
                ? "border-emerald-500/60 bg-emerald-500/10"
                : "border-[#27272f] bg-[#141418] hover:border-[#3c3c48]"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <Zap className="h-4 w-4" /> Full Autopilot Mode
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Scans Julz Kiddies products, generates creatives, publishes to IG + FB, and pushes Meta Ads automatically under your daily spend cap.
            </p>
          </button>

          <button
            type="button"
            onClick={() => void setOperationMode("APPROVAL")}
            className={`rounded-lg border p-4 text-left cursor-pointer transition-colors ${
              (s?.operation_mode ?? "APPROVAL") === "APPROVAL"
                ? "border-sky-500/60 bg-sky-500/10"
                : "border-[#27272f] bg-[#141418] hover:border-[#3c3c48]"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
              <ShieldCheck className="h-4 w-4" /> Human Approval Mode
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              AI prepares seasonal campaigns, IG + FB posts, and paid ads — nothing goes live until you click Approve below.
            </p>
          </button>
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={s?.require_ad_approval ?? true}
            onChange={() => void toggleAdApprovalOnly()}
          />
          <span>Always require human approval before pushing a paid Meta Ad (even in Autopilot mode)</span>
        </label>
      </div>

      {/* Seasonal Catalog Scanner */}
      <div className="flat-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Radar className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Seasonal Catalog Scanner — {season?.title || "Detecting..."}
              </h2>
              <p className="text-xs text-zinc-400">
                {season?.subtitle}
              </p>
            </div>
          </div>
          <select
            value={seasonOverride}
            onChange={(e) => setSeasonOverride(e.target.value)}
            className="flat-input px-3 py-1.5 text-xs"
          >
            <option value="">Auto-Detect Season</option>
            {SEASON_TAG_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                Override: {opt.label}
              </option>
            ))}
          </select>
        </div>

        {scanning ? (
          <div className="text-xs text-zinc-500 font-mono py-4">Scanning website catalog...</div>
        ) : recs.length === 0 ? (
          <div className="text-xs text-zinc-500 py-4 border border-dashed border-[#27272f] rounded-lg text-center">
            Upload active kids&apos; clothes or shoes in Catalog to see seasonal campaign rankings.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recs.slice(0, 6).map((r) => (
              <div
                key={r.product.id}
                className="rounded-lg border border-[#222228] bg-[#0e0e12] p-3.5 flex gap-3"
              >
                <img
                  src={`/api/media/${r.product.image_path}`}
                  alt={r.product.name}
                  className="w-16 h-20 object-cover rounded border border-[#27272f] shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {r.product.name}
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                      {r.score} pts
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-500">
                    {r.product.category} · {r.product.age_group} · {r.recommended_format === "REEL_VIDEO" ? "9:16 Reel" : "4:5 Post"}
                  </div>
                  <div className="text-[11px] text-zinc-400 line-clamp-2">
                    {r.reasons.join(" • ")}
                  </div>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => void runCampaign(r.product.id)}
                    className="inline-flex items-center gap-1 mt-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" /> Push This Item ({s?.operation_mode === "AUTOPILOT" ? "Auto" : "Stage"})
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Approval Queue */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Pending Approval Queue ({pending.length})
          </h2>
        </div>

        {pending.length === 0 ? (
          <div className="flat-card p-8 text-center text-xs text-zinc-500">
            No items waiting for approval. Click &quot;Scan &amp; Create Seasonal Campaign&quot; above to generate drafts.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pending.map((item) => (
              <div key={item.id} className="flat-card p-4 flex flex-col gap-3">
                <div className="flex gap-3">
                  {item.preview_image_path && (
                    <img
                      src={`/api/media/${item.preview_image_path}`}
                      alt={item.title}
                      className="w-20 h-24 object-cover rounded border border-[#2c2c35] shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-300">
                        {item.item_type}
                      </span>
                      {item.channels.map((ch) => (
                        <span key={ch} className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[#2c2c35] bg-[#16161b] text-zinc-300">
                          {ch}
                        </span>
                      ))}
                      {item.proposed_budget_cents > 0 && (
                        <span className="font-mono text-[10px] text-emerald-300">
                          ₦{(item.proposed_budget_cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/day
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="text-xs text-zinc-300 line-clamp-2">{item.summary}</p>
                    <p className="text-[11px] text-zinc-500">{item.reason}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#222228]">
                  <input
                    value={rejectNotes[item.id] ?? ""}
                    onChange={(e) =>
                      setRejectNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Optional feedback if rejecting..."
                    className="flat-input flex-1 min-w-[160px] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={actingId === item.id}
                    onClick={() => void handleReject(item.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={actingId === item.id}
                    onClick={() => void handleApprove(item.id)}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-50"
                  >
                    {actingId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Approve &amp; Push Live
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="flat-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[#222228] text-xs font-semibold text-white bg-[#0d0d10]">
            Recent Decisions ({history.length})
          </div>
          <div className="divide-y divide-[#1c1c22]">
            {history.slice(0, 12).map((h) => (
              <div key={h.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="text-zinc-200 font-medium truncate">{h.title}</div>
                  {h.feedback_note && (
                    <div className="text-[11px] text-zinc-500">Feedback: {h.feedback_note}</div>
                  )}
                </div>
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 ${
                    h.status === "EXECUTED"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-rose-500/40 bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {h.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
