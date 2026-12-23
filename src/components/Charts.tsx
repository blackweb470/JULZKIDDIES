"use client";

import React from "react";
import type { ChartAngleStat, ChartTimelinePoint } from "@/lib/types";

export function SpendCapGauge({
  committedCents,
  maxCents,
}: {
  committedCents: number;
  maxCents: number;
}) {
  const pct = maxCents > 0 ? Math.min(100, Math.round((committedCents / maxCents) * 100)) : 0;
  const r = 46;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const color =
    pct >= 90 ? "#fb7185" : pct >= 70 ? "#fbbf24" : "#34d399";

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg width="124" height="124" viewBox="0 0 124 124" className="-rotate-90">
        <circle
          cx="62"
          cy="62"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="10"
        />
        <circle
          cx="62"
          cy="62"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 600ms ease, stroke 300ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-white tabular-nums">{pct}%</span>
        <span className="text-[10px] uppercase tracking-wider text-zinc-400">
          Cap Used
        </span>
      </div>
    </div>
  );
}

export function PerformanceCurveChart({
  data,
}: {
  data: ChartTimelinePoint[];
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[190px] flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/20 text-center px-4">
        <div className="text-xs font-medium text-zinc-300">
          Awaiting live performance curve
        </div>
        <div className="text-[11px] text-zinc-500 mt-1">
          Run an autonomous mission to start plotting spend vs. DM/WhatsApp chats.
        </div>
      </div>
    );
  }

  const pts =
    data.length === 1
      ? [
          { label: "Start", spend_usd: 0, chats: 0, ctr: 0 },
          data[0],
        ]
      : data;

  const width = 560;
  const height = 185;
  const padX = 36;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const maxSpend = Math.max(10, ...pts.map((p) => p.spend_usd));
  const maxChats = Math.max(3, ...pts.map((p) => p.chats));

  const xAt = (i: number) => padX + (i / Math.max(1, pts.length - 1)) * innerW;
  const ySpend = (v: number) => padY + innerH - (v / maxSpend) * innerH;
  const yChats = (v: number) => padY + innerH - (v / maxChats) * innerH;

  const spendLine = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i)} ${ySpend(p.spend_usd)}`)
    .join(" ");
  const spendArea = `${spendLine} L ${xAt(pts.length - 1)} ${padY + innerH} L ${xAt(0)} ${padY + innerH} Z`;
  const chatsLine = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i)} ${yChats(p.chats)}`)
    .join(" ");

  return (
    <div className="w-full overflow-hidden">
      <div className="flex items-center justify-end gap-4 text-[11px] mb-2">
        <span className="inline-flex items-center gap-1.5 text-zinc-400">
          <span className="h-2 w-2 rounded-full bg-indigo-400" />
          Spend ($)
        </span>
        <span className="inline-flex items-center gap-1.5 text-zinc-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          DM/WA Chats
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[185px] overflow-visible"
      >
        <defs>
          <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(99,102,241,0.35)" />
            <stop offset="100%" stopColor="rgba(99,102,241,0.0)" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => {
          const y = padY + innerH * t;
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 4"
            />
          );
        })}
        <path d={spendArea} fill="url(#spendFill)" />
        <path
          d={spendLine}
          fill="none"
          stroke="#818cf8"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={chatsLine}
          fill="none"
          stroke="#34d399"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map((p, i) => (
          <g key={`${p.label}-${i}`}>
            <circle
              cx={xAt(i)}
              cy={yChats(p.chats)}
              r="3.5"
              fill="#050508"
              stroke="#34d399"
              strokeWidth="2"
            />
            <text
              x={xAt(i)}
              y={height - 2}
              fill="#71717a"
              fontSize="10"
              textAnchor="middle"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function AnglePerformanceBars({
  angles,
}: {
  angles: ChartAngleStat[];
}) {
  if (!angles || angles.length === 0) {
    return (
      <div className="h-[160px] flex items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/20 text-xs text-zinc-500">
        No creative angles ranked yet.
      </div>
    );
  }

  const maxCtr = Math.max(2, ...angles.map((a) => a.ctr));

  return (
    <div className="space-y-3">
      {angles.map((a) => {
        const widthPct = Math.max(6, Math.round((a.ctr / maxCtr) * 100));
        return (
          <div key={a.angle} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-zinc-200 font-medium truncate">
                {a.angle}
              </span>
              <span className="text-zinc-400 tabular-nums shrink-0">
                <span className="text-emerald-400 font-semibold">{a.chats} chats</span>{" "}
                • {a.ctr.toFixed(2)}% CTR
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-teal-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
