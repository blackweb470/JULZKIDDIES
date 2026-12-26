"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Bookmark,
  BrainCircuit,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Database,
  MessageSquare,
  Radar,
  Settings,
  Shirt,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { useShell } from "./ShellProvider";

const CORE_NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: Activity },
  { href: "/products", label: "Products", icon: Shirt },
  { href: "/deals", label: "Orders & DMs", icon: MessageSquare },
  { href: "/content", label: "Posts & Reels", icon: CalendarDays },
  { href: "/moodboard", label: "Video Vault", icon: Bookmark },
];

const ADVANCED_NAV_ITEMS = [
  { href: "/approvals", label: "Approvals & Season", icon: CheckSquare },
  { href: "/growth", label: "Growth & Profit", icon: TrendingUp },
  { href: "/creatives", label: "UGC Studio", icon: Clapperboard },
  { href: "/intelligence", label: "Trend Radar", icon: Radar },
  { href: "/autopilot", label: "Autopilot", icon: BrainCircuit },
  { href: "/data", label: "Data & Logs", icon: Database },
];

export function Sidebar() {
  const pathname = usePathname();
  const { dashboard } = useShell();
  const s = dashboard?.settings;

  const isOnAdvanced = ADVANCED_NAV_ITEMS.some((item) =>
    pathname.startsWith(item.href)
  );
  const [showAdvanced, setShowAdvanced] = useState(isOnAdvanced);

  const statusDot = (on?: boolean) => (
    <span
      className={`h-1.5 w-1.5 rounded-full ${on ? "bg-emerald-500" : "bg-zinc-600"}`}
    />
  );

  const renderItem = (item: (typeof CORE_NAV_ITEMS)[number]) => {
    const Icon = item.icon;
    const active =
      item.href === "/admin"
        ? pathname === "/admin"
        : pathname.startsWith(item.href);

    const badgeCount =
      item.href === "/deals"
        ? dashboard?.kpis.pending_receipts || dashboard?.kpis.open_deals || 0
        : item.href === "/approvals"
          ? dashboard?.kpis.pending_approvals || 0
          : 0;

    return (
      <Link
        key={item.href}
        href={item.href}
        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
          active
            ? "bg-[#1a1a21] text-white border border-[#2b2b34]"
            : "text-zinc-400 hover:text-zinc-100 hover:bg-[#141418] border border-transparent"
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Icon
            className={`h-4 w-4 ${active ? "text-emerald-400" : "text-zinc-500"}`}
          />
          {item.label}
        </span>
        {badgeCount > 0 && (
          <span
            className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
              (dashboard?.kpis.pending_receipts ?? 0) > 0
                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                : "border-[#2c2c35] bg-[#16161b] text-zinc-300"
            }`}
          >
            {badgeCount}
          </span>
        )}
      </Link>
    );
  };

  const pendingApprovals = dashboard?.kpis.pending_approvals || 0;

  return (
    <aside className="hidden md:flex md:w-56 md:flex-col border-r border-[#222228] bg-[#0c0c0e]">
      <div className="flex items-center justify-between px-4 h-14 border-b border-[#222228]">
        <div className="flex items-center gap-2.5 min-w-0">
          {s?.brand_logo_path ? (
            <img
              src={`/api/media/${s.brand_logo_path}`}
              alt="Brand logo"
              className="h-7 w-7 rounded object-cover border border-[#2c2c35] shrink-0"
            />
          ) : (
            <div className="h-6 w-6 rounded bg-emerald-500 text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
              {(s?.brand_name || "J").slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className="font-semibold tracking-tight text-white text-sm truncate">
            {s?.brand_name || "Julz Kiddies"}
          </span>
        </div>
        <span className="font-mono text-[10px] text-zinc-500 shrink-0">JULZ</span>
      </div>

      <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
        <div className="px-3 pt-1 pb-1 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
          Daily Store
        </div>
        <div className="space-y-0.5">{CORE_NAV_ITEMS.map(renderItem)}</div>

        <div className="pt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-1.5 rounded-md text-[11px] font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-300 hover:bg-[#141418] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              {showAdvanced ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              Advanced AI Tools
            </span>
            {!showAdvanced && pendingApprovals > 0 && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-amber-300">
                {pendingApprovals}
              </span>
            )}
          </button>

          {showAdvanced && (
            <div className="mt-1 space-y-0.5 pl-1">
              {ADVANCED_NAV_ITEMS.map(renderItem)}
            </div>
          )}
        </div>
      </nav>

      <div className="p-2.5 space-y-1.5 border-t border-[#222228]">
        <Link
          href="/settings"
          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
            pathname.startsWith("/settings")
              ? "bg-[#1a1a21] text-white border border-[#2b2b34]"
              : "text-zinc-400 hover:text-zinc-100 hover:bg-[#141418] border border-transparent"
          }`}
        >
          <Settings
            className={`h-4 w-4 ${
              pathname.startsWith("/settings") ? "text-emerald-400" : "text-zinc-500"
            }`}
          />
          Settings &amp; Keys
        </Link>

        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[12px] font-medium border border-[#2c2c35] bg-[#141419] text-zinc-200 hover:bg-[#1c1c23] hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            <ShoppingBag className="h-3.5 w-3.5 text-emerald-400" />
            Open Public Store
          </span>
          <ArrowUpRight className="h-3.5 w-3.5 text-zinc-500" />
        </Link>

        <div className="px-3 py-2 flat-surface text-[11px] flex items-center justify-between text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            {statusDot(s?.has_anthropic_key || s?.has_gemini_key)} AI
          </span>
          <span className="inline-flex items-center gap-1.5">
            {statusDot(s?.has_meta_ai_key || s?.has_higgsfield_key)} Video
          </span>
          <span className="inline-flex items-center gap-1.5">
            {statusDot(s?.has_meta_token)} Meta
          </span>
        </div>
      </div>
    </aside>
  );
}
