"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertOctagon,
  Loader2,
  LogOut,
  Play,
  Power,
  RotateCcw,
} from "lucide-react";
import { useShell } from "./ShellProvider";

function usd(cents: number) {
  return `₦${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function TopGuardrailBar() {
  const router = useRouter();
  const {
    dashboard,
    runningCycle,
    triggerCycle,
    toggleAutopilot,
    activateKillSwitch,
    resetKillSwitch,
    notify,
    refresh,
  } = useShell();

  const settings = dashboard?.settings;
  const spend = dashboard?.spend;
  const isLive = settings?.execution_mode === "LIVE";
  const killed = settings?.kill_switch_active ?? false;
  const autoOn = settings?.autopilot_enabled ?? false;
  const opMode = settings?.operation_mode ?? "APPROVAL";

  const toggleOperationMode = async () => {
    const next = opMode === "AUTOPILOT" ? "APPROVAL" : "AUTOPILOT";
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation_mode: next,
        require_ad_approval: next === "APPROVAL",
      }),
    });
    if (res.ok) {
      notify(
        "success",
        next === "AUTOPILOT"
          ? "Switched to FULL AUTOPILOT (campaigns auto-launch under caps)."
          : "Switched to HUMAN APPROVAL (ads & seasonal posts stage for review)."
      );
      await refresh();
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#222228] bg-[#09090b]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 h-14">
        <div className="flex items-center gap-2.5">
          <Link
            href="/settings"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-mono font-medium border ${
              killed
                ? "border-rose-500/50 bg-rose-500/10 text-rose-300"
                : isLive
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-[#2b2b34] bg-[#141418] text-amber-300"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                killed ? "bg-rose-400" : isLive ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {killed ? "KILLED" : isLive ? "LIVE ADS" : "SIMULATION"}
          </Link>

          {spend && (
            <Link
              href="/autopilot"
              className="hidden sm:inline-flex items-center gap-2 rounded-md border border-[#222228] bg-[#111114] px-3 py-1 text-[11px] hover:border-[#34343f]"
            >
              <span className="text-zinc-500">Daily Cap</span>
              <span className="font-mono text-zinc-100 tabular-nums">
                {usd(spend.committed_daily_budget_cents)} / {usd(spend.max_daily_budget_cents)}
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => void toggleOperationMode()}
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-mono font-medium cursor-pointer ${
              opMode === "AUTOPILOT"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-sky-500/40 bg-sky-500/10 text-sky-300"
            }`}
            title="Switch between Full Autopilot and Human Approval mode"
          >
            {opMode === "AUTOPILOT" ? "MODE: AUTOPILOT" : "MODE: APPROVAL"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleAutopilot(!autoOn)}
            disabled={killed}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer ${
              autoOn
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-[#27272f] bg-[#141418] text-zinc-300 hover:bg-[#1b1b22]"
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            Autopilot {autoOn ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={() => void triggerCycle()}
            disabled={runningCycle || killed}
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            {runningCycle ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            {runningCycle ? "Running" : "Run Cycle"}
          </button>

          {killed ? (
            <button
              type="button"
              onClick={() => void resetKillSwitch()}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void activateKillSwitch()}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 cursor-pointer"
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              Kill Switch
            </button>
          )}

          <button
            type="button"
            onClick={async () => {
              await fetch("/api/auth/admin/logout", { method: "POST" });
              router.replace("/login");
              router.refresh();
            }}
            title="Sign out of Admin OS"
            className="inline-flex items-center gap-1 rounded-md border border-[#27272f] bg-[#141418] px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex md:hidden items-center gap-1.5 overflow-x-auto px-4 pb-2.5 text-[11px] border-t border-[#18181e] pt-2">
        {[
          { href: "/", label: "Command" },
          { href: "/approvals", label: "Approvals" },
          { href: "/deals", label: "Deals" },
          { href: "/content", label: "Content" },
          { href: "/intelligence", label: "Intel" },
          { href: "/moodboard", label: "Moodboard" },
          { href: "/products", label: "Catalog" },
          { href: "/creatives", label: "UGC" },
          { href: "/autopilot", label: "Autopilot" },
          { href: "/data", label: "Data" },
          { href: "/settings", label: "Connections" },
        ].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="shrink-0 rounded-md border border-[#27272f] bg-[#141418] px-2.5 py-1 text-zinc-300"
          >
            {link.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
