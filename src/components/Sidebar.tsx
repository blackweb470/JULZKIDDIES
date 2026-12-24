"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Bookmark,
  BrainCircuit,
  CalendarDays,
  CheckSquare,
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

const NAV_ITEMS = [
  { href: "/admin", label: "Command", icon: Activity },
  { href: "/growth", label: "Growth & Profit", icon: TrendingUp },
  { href: "/approvals", label: "Approvals & Season", icon: CheckSquare },
  { href: "/deals", label: "Deals Inbox", icon: MessageSquare },
  { href: "/content", label: "Brand Content", icon: CalendarDays },
  { href: "/intelligence", label: "Intelligence", icon: Radar },
  { href: "/moodboard", label: "Video & Style Vault", icon: Bookmark },
  { href: "/products", label: "Catalog", icon: Shirt },
  { href: "/creatives", label: "UGC Studio", icon: Clapperboard },
  { href: "/autopilot", label: "Autopilot", icon: BrainCircuit },
  { href: "/data", label: "Data & Logs", icon: Database },
  { href: "/settings", label: "Connections", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { dashboard } = useShell();
  const s = dashboard?.settings;

  const statusDot = (on?: boolean) => (
    <span
      className={`h-1.5 w-1.5 rounded-full ${on ? "bg-emerald-500" : "bg-zinc-600"}`}
    />
  );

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
              {(s?.brand_name || "S").slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className="font-semibold tracking-tight text-white text-sm truncate">
            {s?.brand_name || "Julz Kiddies"}
          </span>
        </div>
        <span className="font-mono text-[10px] text-zinc-500 shrink-0">JULZ</span>
      </div>

      <nav className="flex-1 p-2.5 space-y-0.5">
        {NAV_ITEMS.map((item) => {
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
        })}
      </nav>

      <div className="px-2.5 pb-1">
        <Link
          href="/store"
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
      </div>

      <div className="p-3 m-2.5 flat-surface text-[11px] space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
          Brains &amp; Engines
        </div>
        <div className="flex items-center justify-between text-zinc-400">
          <span>Gemini</span>
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            {statusDot(s?.has_gemini_key)}
            {s?.has_gemini_key ? "ON" : "SIM"}
          </span>
        </div>
        <div className="flex items-center justify-between text-zinc-400">
          <span>Claude</span>
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            {statusDot(s?.has_anthropic_key)}
            {s?.has_anthropic_key ? "ON" : "OFF"}
          </span>
        </div>
        <div className="flex items-center justify-between text-zinc-400">
          <span>OpenAI</span>
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            {statusDot(s?.has_openai_key)}
            {s?.has_openai_key ? "ON" : "OFF"}
          </span>
        </div>
        <div className="h-px bg-[#27272f] my-1.5" />
        <div className="flex items-center justify-between text-zinc-400">
          <span>Nano Banana 3</span>
          {statusDot(s?.has_gemini_key)}
        </div>
        <div className="flex items-center justify-between text-zinc-400">
          <span>Higgsfield AI</span>
          {statusDot(s?.has_higgsfield_key)}
        </div>
        <div className="flex items-center justify-between text-zinc-400">
          <span>Meta v22.0</span>
          {statusDot(s?.has_meta_token)}
        </div>
      </div>
    </aside>
  );
}
