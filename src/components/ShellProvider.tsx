"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { DashboardPayload } from "@/lib/types";

interface ShellContextValue {
  dashboard: DashboardPayload | null;
  loading: boolean;
  runningCycle: boolean;
  toast: { type: "success" | "error" | "info"; text: string } | null;
  refresh: () => Promise<void>;
  triggerCycle: () => Promise<void>;
  toggleAutopilot: (enabled: boolean) => Promise<void>;
  activateKillSwitch: () => Promise<void>;
  resetKillSwitch: () => Promise<void>;
  notify: (type: "success" | "error" | "info", text: string) => void;
}

const ShellContext = createContext<ShellContextValue | null>(null);

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningCycle, setRunningCycle] = useState(false);
  const [toast, setToast] = useState<ShellContextValue["toast"]>(null);

  const notify = useCallback((type: "success" | "error" | "info", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as DashboardPayload;
        setDashboard(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      void refresh();
    }, 20000);
    return () => clearInterval(timer);
  }, [refresh]);

  const triggerCycle = useCallback(async () => {
    setRunningCycle(true);
    try {
      const res = await fetch("/api/autopilot/run", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Autopilot cycle failed.");
      } else {
        notify("success", data.run?.summary || "Autopilot cycle completed.");
      }
      await refresh();
    } catch {
      notify("error", "Network error while running autopilot cycle.");
    } finally {
      setRunningCycle(false);
    }
  }, [notify, refresh]);

  const toggleAutopilot = useCallback(
    async (enabled: boolean) => {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autopilot_enabled: enabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Failed to toggle autopilot.");
      } else {
        notify(
          enabled ? "success" : "info",
          enabled
            ? "Autonomous loop enabled. It will run on your configured schedule."
            : "Autopilot paused."
        );
      }
      await refresh();
    },
    [notify, refresh]
  );

  const activateKillSwitch = useCallback(async () => {
    const res = await fetch("/api/autopilot/kill-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ACTIVATE" }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("error", data.error || "Kill switch failed.");
    } else {
      notify(
        "error",
        `KILL SWITCH ACTIVE — ${data.pausedCount ?? 0} active ad(s) paused and autopilot halted.`
      );
    }
    await refresh();
  }, [notify, refresh]);

  const resetKillSwitch = useCallback(async () => {
    const res = await fetch("/api/autopilot/kill-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RESET" }),
    });
    if (res.ok) {
      notify("info", "Kill switch cleared. Autopilot remains paused until you enable it.");
    }
    await refresh();
  }, [notify, refresh]);

  return (
    <ShellContext.Provider
      value={{
        dashboard,
        loading,
        runningCycle,
        toast,
        refresh,
        triggerCycle,
        toggleAutopilot,
        activateKillSwitch,
        resetKillSwitch,
        notify,
      }}
    >
      {children}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-md transition-all border-zinc-700 bg-zinc-900/95">
          <div
            className={
              toast.type === "success"
                ? "text-emerald-400 font-medium"
                : toast.type === "error"
                  ? "text-rose-400 font-medium"
                  : "text-amber-300 font-medium"
            }
          >
            {toast.text}
          </div>
        </div>
      )}
    </ShellContext.Provider>
  );
}

export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used inside ShellProvider");
  return ctx;
}
