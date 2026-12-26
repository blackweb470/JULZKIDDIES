"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Database,
  DollarSign,
  Download,
  History,
  Loader2,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import {
  BRAND_KNOWLEDGE_CATEGORIES,
  type AdWithDetails,
  type AgentStepEvent,
  type AutopilotAction,
  type BrandKnowledgeCategory,
  type BrandKnowledgeItem,
  type MetaHistoricalAd,
  type Product,
  type ProjectMemoryEntry,
  type SalesOrder,
  type StoreOrder,
} from "@/lib/types";

type DataTab = "BRAND" | "SALES" | "HISTORY" | "AUDIT";

interface OverviewResponse {
  knowledge: BrandKnowledgeItem[];
  orders: SalesOrder[];
  sales_totals: { total_revenue_cents: number; total_orders: number };
  historical_ads: MetaHistoricalAd[];
  ads: AdWithDetails[];
  products: Product[];
  actions: AutopilotAction[];
  traces: AgentStepEvent[];
  project_memory?: ProjectMemoryEntry[];
  ai_context_snapshot: Record<string, unknown>;
}

function fmtUsd(cents: number | null | undefined) {
  if (cents === null || cents === undefined) return "—";
  return `₦${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function DataControlPage() {
  const { dashboard, notify, refresh } = useShell();
  const [tab, setTab] = useState<DataTab>("BRAND");
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [storeOrders, setStoreOrders] = useState<StoreOrder[]>([]);
  const [confirmingOrderId, setConfirmingOrderId] = useState<number | null>(null);
  const [bookingOrderId, setBookingOrderId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  // Brand Kit
  const [logoUploading, setLogoUploading] = useState(false);
  const [kCategory, setKCategory] = useState<BrandKnowledgeCategory>("SIZING_GUIDE");
  const [kTitle, setKTitle] = useState("");
  const [kContent, setKContent] = useState("");
  const [kSaving, setKSaving] = useState(false);

  // Sales Order
  const [sAdId, setSAdId] = useState<string>("");
  const [sProdId, setSProdId] = useState<string>("");
  const [sChannel, setSChannel] = useState<SalesOrder["channel"]>("INSTAGRAM_DM");
  const [sHandle, setSHandle] = useState("");
  const [sAmount, setSAmount] = useState("");
  const [sQty, setSQty] = useState("1");
  const [sNotes, setSNotes] = useState("");
  const [sSaving, setSSaving] = useState(false);

  // Meta History Import
  const [importing, setImporting] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const [res, ordersRes] = await Promise.all([
        fetch("/api/data/overview", { cache: "no-store" }),
        fetch("/api/store/orders", { cache: "no-store" }),
      ]);
      if (res.ok) {
        setData((await res.json()) as OverviewResponse);
      }
      if (ordersRes.ok) {
        const oj = (await ordersRes.json()) as { orders?: StoreOrder[] };
        setStoreOrders(oj.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const handleConfirmStoreOrder = async (orderId: number) => {
    setConfirmingOrderId(orderId);
    try {
      const res = await fetch(`/api/store/orders/${orderId}/mark-paid`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Failed to confirm order.");
      } else {
        const trackNote = json.order?.tracking_number
          ? ` Courier booked (${json.order.tracking_number}).`
          : "";
        notify(
          "success",
          json.already_paid
            ? "Order was already confirmed paid."
            : `Order ${json.order?.order_ref || ""} confirmed PAID & added to ROAS!${trackNote}`
        );
        await loadOverview();
        await refresh();
      }
    } finally {
      setConfirmingOrderId(null);
    }
  };

  const handleBookPickup = async (orderId: number) => {
    setBookingOrderId(orderId);
    try {
      const res = await fetch(`/api/store/orders/${orderId}/book-pickup`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Failed to book Terminal Africa pickup.");
      } else {
        notify("success", json.message || `Pickup scheduled (${json.order?.tracking_number || ""}).`);
        await loadOverview();
      }
    } finally {
      setBookingOrderId(null);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleLogoUpload = async (file: File | null) => {
    if (!file) return;
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("logo", file);
      const res = await fetch("/api/settings/logo", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Logo upload failed.");
      } else {
        notify("success", "Brand logo saved & visible across Starex.");
        await refresh();
        await loadOverview();
      }
    } finally {
      setLogoUploading(false);
    }
  };

  const handleAddKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kTitle.trim() || !kContent.trim()) return;
    setKSaving(true);
    try {
      const res = await fetch("/api/data/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: kCategory,
          title: kTitle.trim(),
          content: kContent.trim(),
        }),
      });
      if (res.ok) {
        setKTitle("");
        setKContent("");
        notify("success", "Added to Brand Knowledge Vault — every AI agent now sees it.");
        await loadOverview();
        await refresh();
      }
    } finally {
      setKSaving(false);
    }
  };

  const handleLogSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = Math.round(Number(sAmount) * 100);
    if (!amountCents || amountCents <= 0) {
      notify("error", "Enter a valid sale amount.");
      return;
    }
    setSSaving(true);
    try {
      const res = await fetch("/api/data/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ad_id: sAdId ? Number(sAdId) : null,
          product_id: sProdId ? Number(sProdId) : null,
          channel: sChannel,
          customer_handle: sHandle.trim(),
          amount_cents: amountCents,
          quantity: Math.max(1, Number(sQty) || 1),
          notes: sNotes.trim(),
        }),
      });
      if (res.ok) {
        setSAmount("");
        setSHandle("");
        setSNotes("");
        setSQty("1");
        notify("success", "Closed order logged! ROAS updated for your AI Media Buyer.");
        await loadOverview();
        await refresh();
      }
    } finally {
      setSSaving(false);
    }
  };

  const handleImportMeta = async (demo: boolean) => {
    setImporting(true);
    try {
      const res = await fetch("/api/meta/import-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date_preset: "last_90d", demo }),
      });
      const json = await res.json();
      notify(json.ok ? "success" : "error", json.message || "Import finished.");
      await loadOverview();
      await refresh();
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadAudit = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `starex-audit-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyContext = async () => {
    if (!data) return;
    await navigator.clipboard.writeText(
      JSON.stringify(data.ai_context_snapshot, null, 2)
    );
    notify("info", "Copied live AI context snapshot to clipboard.");
  };

  const logoPath = dashboard?.settings.brand_logo_path;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Data, Brand Kit &amp; Full Audit Logs
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Total transparency and control over everything your AI sees: logo, brand facts, closed sales/ROAS, past Meta ads, and raw logs.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadAudit}
          disabled={!data}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#16161b] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#1f1f27] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export Full Audit JSON
        </button>
      </div>

      {/* Flat Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#222228] pb-3">
        {[
          { key: "BRAND" as const, label: "1. Brand Logo & Knowledge", icon: BookOpen },
          { key: "SALES" as const, label: "2. Closed Sales & ROAS", icon: DollarSign },
          { key: "HISTORY" as const, label: "3. Past Meta Ads History", icon: History },
          { key: "AUDIT" as const, label: "4. What AI Sees & Audit Log", icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                tab === t.key
                  ? "bg-zinc-100 text-zinc-950 border-zinc-100"
                  : "bg-[#111114] text-zinc-400 border-[#222228] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading && !data ? (
        <div className="text-xs text-zinc-500 font-mono">Loading data vault...</div>
      ) : tab === "BRAND" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Logo Upload Card */}
          <div className="flat-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Brand Logo</h2>
            <div className="h-44 rounded-lg border border-dashed border-[#2c2c35] bg-[#0b0b0e] flex items-center justify-center overflow-hidden">
              {logoPath ? (
                <img
                  src={`/api/media/${logoPath}`}
                  alt="Brand Logo"
                  className="max-h-36 max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-zinc-500">No logo uploaded yet</span>
              )}
            </div>
            <label className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-100 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-white cursor-pointer">
              {logoUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {logoUploading ? "Uploading..." : "Upload Logo (PNG/JPG/WebP)"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleLogoUpload(e.target.files?.[0] ?? null)}
              />
            </label>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Your logo displays in the Starex sidebar and tells the Creative Director &amp; Ad Critic to keep branding consistent on packaging, unboxing, and close-up garment shots.
            </p>
          </div>

          {/* Knowledge Vault */}
          <div className="lg:col-span-2 space-y-4">
            <form onSubmit={handleAddKnowledge} className="flat-card p-5 space-y-3">
              <div className="text-sm font-semibold text-white">
                Add Brand Knowledge (Injected Into Every AI Agent)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={kCategory}
                  onChange={(e) => setKCategory(e.target.value as BrandKnowledgeCategory)}
                  className="flat-input px-3 py-2 text-xs"
                >
                  {BRAND_KNOWLEDGE_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  value={kTitle}
                  onChange={(e) => setKTitle(e.target.value)}
                  placeholder="e.g. Oversized Hoodie Sizing"
                  className="flat-input px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={3}
                value={kContent}
                onChange={(e) => setKContent(e.target.value)}
                placeholder="Write exact facts the AI MUST follow: e.g. 'True-to-size boxy fit. Size down for slim fit. Free nationwide delivery over $100. Pay on delivery available in Lagos.'"
                className="flat-input w-full px-3 py-2 text-xs"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={kSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Save Fact
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {(data?.knowledge ?? []).length === 0 ? (
                <div className="flat-card p-6 text-center text-xs text-zinc-500">
                  No brand knowledge entries yet. Add your sizing chart, delivery info, payment methods, or promos above.
                </div>
              ) : (
                data?.knowledge.map((item) => (
                  <div
                    key={item.id}
                    className="flat-card p-4 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[#2c2c35] bg-[#16161b] text-emerald-300">
                          {item.category}
                        </span>
                        <span className="text-sm font-semibold text-white">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        {item.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/data/knowledge/${item.id}`, { method: "DELETE" });
                        await loadOverview();
                        await refresh();
                      }}
                      className="text-zinc-600 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : tab === "SALES" ? (
        <div className="space-y-4">
          <div className="flat-card grid grid-cols-2 sm:grid-cols-3 divide-x divide-[#222228]">
            <div className="p-4">
              <div className="text-[11px] text-zinc-500">Closed Orders</div>
              <div className="text-xl font-bold text-white mt-1 tabular-nums">
                {data?.sales_totals.total_orders ?? 0}
              </div>
            </div>
            <div className="p-4">
              <div className="text-[11px] text-zinc-500">Total Closed Revenue</div>
              <div className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">
                {fmtUsd(data?.sales_totals.total_revenue_cents ?? 0)}
              </div>
            </div>
            <div className="p-4 col-span-2 sm:col-span-1">
              <div className="text-[11px] text-zinc-500">ROAS Protection</div>
              <div className="text-xs text-zinc-300 mt-1">
                Ads with ≥2.0x ROAS are never auto-killed.
              </div>
            </div>
          </div>

          {/* Storefront Orders */}
          <div className="flat-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[#222228] flex flex-wrap items-center justify-between gap-2 bg-[#0d0d10]">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-emerald-400" />
                <span className="text-sm font-semibold text-white">
                  Pending Storefront Orders
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-300">
                  {storeOrders.filter((o) => o.status === "PENDING_PAYMENT").length} pending
                </span>
              </div>
              <a
                href="/store"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-zinc-400 hover:text-white underline underline-offset-4"
              >
                Open Public Store ↗
              </a>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0d0d10] text-zinc-500 font-mono text-[10px] uppercase border-b border-[#222228]">
                <tr>
                  <th className="px-4 py-2.5">Ref / Source</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Items &amp; Courier</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="px-3 py-2.5">Status / Tracking</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c1c22]">
                {storeOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-zinc-500">
                      No storefront orders yet. Share /store in your bio or ads.
                    </td>
                  </tr>
                ) : (
                  storeOrders.map((so) => (
                    <tr key={so.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px]">
                        <div className="text-white">{so.order_ref}</div>
                        <div className="text-[9px] text-zinc-500">{so.order_source || "WEBSITE"}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-zinc-200">{so.customer_name}</div>
                        <div className="text-[10px] text-zinc-500 font-mono">
                          {so.customer_phone}
                          {so.delivery_state ? ` · ${so.delivery_city || ""}, ${so.delivery_state}` : ""}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-zinc-400">
                        <div>
                          {so.items
                            .map((i) => `${i.quantity}× ${i.product_name} (${i.size})`)
                            .join(", ")}
                        </div>
                        {so.carrier_name && (
                          <div className="text-[10px] text-sky-300 font-mono mt-0.5 flex items-center gap-1">
                            <Truck className="h-3 w-3" /> {so.carrier_name}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-white">
                        {fmtUsd(so.total_cents)}
                      </td>
                      <td className="px-3 py-2.5 space-y-1">
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded border inline-block ${
                            so.status === "PAID"
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                              : so.status === "PENDING_PAYMENT"
                                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                                : "border-[#2c2c35] bg-[#16161b] text-zinc-400"
                          }`}
                        >
                          {so.status}
                        </span>
                        {so.tracking_number && (
                          <div className="font-mono text-[10px] text-emerald-300">
                            {so.tracking_number}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                        {so.status === "PENDING_PAYMENT" ? (
                          <button
                            type="button"
                            disabled={confirmingOrderId === so.id}
                            onClick={() => void handleConfirmStoreOrder(so.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-60"
                          >
                            {confirmingOrderId === so.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            Confirm Paid{so.tship_rate_id ? " & Book" : ""}
                          </button>
                        ) : so.shipping_status !== "PICKUP_SCHEDULED" ? (
                          <button
                            type="button"
                            disabled={bookingOrderId === so.id}
                            onClick={() => void handleBookPickup(so.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20 cursor-pointer disabled:opacity-60"
                          >
                            {bookingOrderId === so.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Truck className="h-3 w-3" />
                            )}
                            Book Pickup
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-emerald-400">
                            Dispatched
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleLogSale} className="flat-card p-5 space-y-3">
            <div className="text-sm font-semibold text-white">
              Log Paid Order (Instagram DM / WhatsApp)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={sAdId}
                onChange={(e) => setSAdId(e.target.value)}
                className="flat-input px-3 py-2 text-xs"
              >
                <option value="">Attribute to Ad (optional)</option>
                {(data?.ads ?? []).map((a) => (
                  <option key={a.id} value={a.id}>
                    #{a.id} • {a.name}
                  </option>
                ))}
              </select>
              <select
                value={sProdId}
                onChange={(e) => setSProdId(e.target.value)}
                className="flat-input px-3 py-2 text-xs"
              >
                <option value="">Product (optional)</option>
                {(data?.products ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={sChannel}
                onChange={(e) => setSChannel(e.target.value as SalesOrder["channel"])}
                className="flat-input px-3 py-2 text-xs"
              >
                <option value="INSTAGRAM_DM">Instagram DM</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="OTHER">Other</option>
              </select>
              <input
                value={sHandle}
                onChange={(e) => setSHandle(e.target.value)}
                placeholder="@customer or phone"
                className="flat-input px-3 py-2 text-xs"
              />
              <input
                type="number"
                step="0.01"
                value={sAmount}
                onChange={(e) => setSAmount(e.target.value)}
                placeholder="Order Amount ($)"
                className="flat-input px-3 py-2 text-xs"
              />
              <input
                type="number"
                min={1}
                value={sQty}
                onChange={(e) => setSQty(e.target.value)}
                placeholder="Qty"
                className="flat-input px-3 py-2 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <input
                value={sNotes}
                onChange={(e) => setSNotes(e.target.value)}
                placeholder="Optional notes (size L, paid via transfer...)"
                className="flat-input flex-1 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={sSaving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Log Sale
              </button>
            </div>
          </form>

          <div className="flat-card overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0d0d10] text-zinc-500 font-mono text-[10px] uppercase border-b border-[#222228]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Channel</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Ad / Product</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c1c22]">
                {(data?.orders ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                      No paid orders logged yet.
                    </td>
                  </tr>
                ) : (
                  data?.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500">
                        {o.created_at}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-300">{o.channel}</td>
                      <td className="px-3 py-2.5 text-zinc-300">
                        {o.customer_handle || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-400">
                        {o.ad_name || o.product_name || "Unattributed"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-400">
                        {fmtUsd(o.amount_cents)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/data/sales/${o.id}`, { method: "DELETE" });
                            await loadOverview();
                            await refresh();
                          }}
                          className="text-zinc-600 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "HISTORY" ? (
        <div className="space-y-4">
          <div className="flat-card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Historical Meta Ads Importer (Last 90 Days)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Let your AI study your past Meta winners &amp; losers before spending a dollar on new ads.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleImportMeta(true)}
                className="rounded-lg border border-[#2c2c35] bg-[#16161b] px-3 py-2 text-xs text-zinc-200 hover:bg-[#1f1f27] cursor-pointer"
              >
                Load Sample History
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleImportMeta(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
              >
                {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Import from Meta API
              </button>
            </div>
          </div>

          <div className="flat-card overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0d0d10] text-zinc-500 font-mono text-[10px] uppercase border-b border-[#222228]">
                <tr>
                  <th className="px-4 py-2.5">Ad Name &amp; Copy</th>
                  <th className="px-3 py-2.5 text-right">Spend</th>
                  <th className="px-3 py-2.5 text-right">CTR</th>
                  <th className="px-3 py-2.5 text-right">Chats</th>
                  <th className="px-3 py-2.5 text-right">Purchases</th>
                  <th className="px-4 py-2.5 text-right">Cost/Chat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c1c22]">
                {(data?.historical_ads ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                      No historical ads imported yet.
                    </td>
                  </tr>
                ) : (
                  data?.historical_ads.map((h) => (
                    <tr key={h.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">{h.name}</div>
                        <div className="text-[11px] text-zinc-500 line-clamp-1">
                          {h.creative_body}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-zinc-300">
                        {fmtUsd(h.spend_cents)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-zinc-300">
                        {h.ctr.toFixed(2)}%
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-emerald-400">
                        {h.conversations_started}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-zinc-200">
                        {h.purchases}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-zinc-400">
                        {fmtUsd(h.cost_per_conversation_cents)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Grounded Project Memory Ledger */}
          <div className="flat-card p-5 space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Grounded Julz Kiddies Project Memory ({(data?.project_memory ?? []).length} entries)
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Every seasonal scan, approval decision, feedback note, IG/FB post, order channel, and Terminal Africa pickup is logged here and injected into the AI so it learns specifically from your project.
              </p>
            </div>
            <div className="divide-y divide-[#1c1c22] border border-[#222228] rounded-lg bg-[#0b0b0e] max-h-[300px] overflow-y-auto">
              {(data?.project_memory ?? []).length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No project memory entries yet. Run a seasonal scan, upload a model, or place an order.
                </div>
              ) : (
                data?.project_memory?.map((pm) => (
                  <div key={pm.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-sky-300">{pm.category}</span>
                      <span className="text-zinc-500">{pm.created_at}</span>
                    </div>
                    <div className="text-xs font-semibold text-white">{pm.title}</div>
                    <div className="text-xs text-zinc-400">{pm.detail}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Exact AI Context Packet */}
          <div className="flat-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  What the AI Sees Right Now (Zero Secrets)
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Live snapshot fed into Gemini, Claude, and OpenAI before every decision.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyContext()}
                className="inline-flex items-center gap-1 rounded border border-[#2c2c35] bg-[#16161b] px-2.5 py-1 text-[11px] text-zinc-200 cursor-pointer"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
            <pre className="rounded-lg border border-[#222228] bg-[#0b0b0e] p-3.5 text-[11px] font-mono text-zinc-300 overflow-auto max-h-[520px]">
              {JSON.stringify(data?.ai_context_snapshot ?? {}, null, 2)}
            </pre>
          </div>

          {/* Master Audit Log */}
          <div className="flat-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Master Audit Log ({(data?.actions ?? []).length} events)
            </h2>
            <div className="divide-y divide-[#1c1c22] border border-[#222228] rounded-lg bg-[#0b0b0e] max-h-[520px] overflow-y-auto">
              {(data?.actions ?? []).length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No logged actions yet.
                </div>
              ) : (
                data?.actions.map((a) => (
                  <div key={a.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-emerald-300">{a.action_type}</span>
                      <span className="text-zinc-500">{a.created_at}</span>
                    </div>
                    <div className="text-xs text-zinc-300 leading-relaxed">
                      {a.reasoning}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
