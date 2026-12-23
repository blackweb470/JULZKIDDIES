"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Loader2,
  Plus,
  Send,
  Settings2,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import type {
  AdWithDetails,
  DealConversation,
  DealMessage,
  DealPipelineStats,
  DealStage,
  Product,
} from "@/lib/types";

const STAGE_STYLE: Record<DealStage, string> = {
  NEW_LEAD: "border-[#2c2c35] bg-[#16161b] text-zinc-300",
  QUALIFYING: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  PAYMENT_SENT: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300",
  RECEIPT_REVIEW: "border-amber-500/50 bg-amber-500/15 text-amber-300",
  PAID: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  LOST: "border-rose-500/30 bg-rose-500/10 text-rose-300",
};

function fmtUsd(cents: number) {
  return `₦${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function DealsInboxPage() {
  const { notify, refresh, dashboard } = useShell();
  const [conversations, setConversations] = useState<DealConversation[]>([]);
  const [stats, setStats] = useState<DealPipelineStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [ads, setAds] = useState<AdWithDetails[]>([]);
  const [filter, setFilter] = useState<"ALL" | "INSTAGRAM_DM" | "WHATSAPP" | "RECEIPT_REVIEW" | "PAID">("ALL");

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<DealMessage[]>([]);
  const [composer, setComposer] = useState("");
  const [sending, setSending] = useState(false);

  const [showSetup, setShowSetup] = useState(false);
  const [payInstructions, setPayInstructions] = useState("");
  const [verifyToken, setVerifyToken] = useState("starex_verify_token");
  const [waPhoneId, setWaPhoneId] = useState("");
  const [pixelId, setPixelId] = useState("");
  const [publicBaseUrl, setPublicBaseUrl] = useState("");
  const [lastWebhookAt, setLastWebhookAt] = useState<string | null>(null);
  const [savingSetup, setSavingSetup] = useState(false);

  const [showSimModal, setShowSimModal] = useState(false);
  const [simChannel, setSimChannel] = useState<"INSTAGRAM_DM" | "WHATSAPP">("INSTAGRAM_DM");
  const [simHandle, setSimHandle] = useState("@buyer_david");
  const [simMsg, setSimMsg] = useState("How much is this hoodie and do you have size L?");
  const [simAdId, setSimAdId] = useState<string>("");
  const [simProdId, setSimProdId] = useState<string>("");
  const [creatingSim, setCreatingSim] = useState(false);

  const [showPaidModal, setShowPaidModal] = useState(false);
  const [paidAmount, setPaidAmount] = useState("");
  const [paidNotes, setPaidNotes] = useState("");
  const [confirmingPaid, setConfirmingPaid] = useState(false);

  const loadList = useCallback(async () => {
    const res = await fetch("/api/deals", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setConversations(data.conversations ?? []);
      setStats(data.stats ?? null);
      setProducts(data.products ?? []);
      setAds(data.ads ?? []);
      if (data.settings) {
        setPayInstructions(data.settings.closer_payment_instructions || "");
        setVerifyToken(data.settings.meta_webhook_verify_token || "starex_verify_token");
        setWaPhoneId(data.settings.meta_whatsapp_phone_number_id || "");
        setPixelId(data.settings.meta_pixel_id || "");
        setPublicBaseUrl(data.settings.public_base_url || "");
        setLastWebhookAt(data.settings.last_webhook_received_at || null);
      }
      if (!selectedId && data.conversations?.length > 0) {
        setSelectedId(data.conversations[0].id);
      }
    }
  }, [selectedId]);

  const loadThread = useCallback(async (id: number) => {
    const res = await fetch(`/api/deals/${id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages ?? []);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedId) void loadThread(selectedId);
    else setMessages([]);
  }, [selectedId, loadThread]);

  const selected = conversations.find((c) => c.id === selectedId) ?? null;

  const handleSaveSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSetup(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          closer_payment_instructions: payInstructions,
          meta_webhook_verify_token: verifyToken.trim() || "starex_verify_token",
          meta_whatsapp_phone_number_id: waPhoneId.trim(),
          meta_pixel_id: pixelId.trim(),
          public_base_url: publicBaseUrl.trim(),
        }),
      });
      if (res.ok) {
        notify("success", "AI Closer & Meta Webhook settings saved.");
        setShowSetup(false);
        await refresh();
      }
    } finally {
      setSavingSetup(false);
    }
  };

  const handleToggleGlobalCloser = async () => {
    const next = !dashboard?.settings.closer_enabled;
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ closer_enabled: next }),
    });
    if (res.ok) {
      notify("info", `AI Auto-Closer turned ${next ? "ON" : "OFF"}.`);
      await refresh();
    }
  };

  const handleSimCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simHandle.trim() || !simMsg.trim()) return;
    setCreatingSim(true);
    try {
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: simChannel,
          customer_handle: simHandle.trim(),
          body: simMsg.trim(),
          ad_id: simAdId ? Number(simAdId) : null,
          product_id: simProdId ? Number(simProdId) : null,
          auto_reply: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowSimModal(false);
        setSelectedId(data.conversation.id);
        notify("success", "Inbound DM simulated & AI Closer replied.");
        await loadList();
        await loadThread(data.conversation.id);
        await refresh();
      } else {
        notify("error", data.error || "Failed to simulate DM.");
      }
    } finally {
      setCreatingSim(false);
    }
  };

  const handleThreadAction = async (
    mode: "HUMAN" | "AI_DRAFT" | "AI_SEND" | "CUSTOMER_SIM"
  ) => {
    if (!selected) return;
    if ((mode === "HUMAN" || mode === "CUSTOMER_SIM") && !composer.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/deals/${selected.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, text: composer.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Action failed.");
        return;
      }
      if (mode === "AI_DRAFT" && data.draft?.replyText) {
        setComposer(data.draft.replyText);
        notify("info", `AI drafted reply [${data.draft.intent}]. Review & click Send.`);
      } else {
        setComposer("");
        await loadList();
        await loadThread(selected.id);
        await refresh();
      }
    } finally {
      setSending(false);
    }
  };

  const handleStageChange = async (stage: DealStage) => {
    if (!selected) return;
    await fetch(`/api/deals/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    await loadList();
    await refresh();
  };

  const handleConfirmPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const cents = Math.round(Number(paidAmount) * 100);
    if (!cents || cents <= 0) {
      notify("error", "Enter a valid paid amount.");
      return;
    }
    setConfirmingPaid(true);
    try {
      const res = await fetch(`/api/deals/${selected.id}/mark-paid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount_cents: cents,
          notes: paidNotes.trim() || undefined,
          send_confirmation: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowPaidModal(false);
        setPaidAmount("");
        setPaidNotes("");
        notify(
          "success",
          `Deal CLOSED (₦${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) — ROAS updated${data.capi_sent ? " + Meta CAPI Purchase sent!" : "!"}`
        );
        await loadList();
        await loadThread(selected.id);
        await refresh();
      }
    } finally {
      setConfirmingPaid(false);
    }
  };

  const filtered = conversations.filter((c) => {
    if (filter === "ALL") return true;
    if (filter === "INSTAGRAM_DM" || filter === "WHATSAPP") return c.channel === filter;
    return c.stage === filter;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Deals Inbox — IG DM &amp; WhatsApp Closer
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            AI qualifies buyers, shares payment details, flags receipts for verification &amp; updates true ad ROAS on close.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleGlobalCloser()}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              dashboard?.settings.closer_enabled
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-[#27272f] bg-[#141418] text-zinc-400"
            }`}
          >
            Auto-Closer {dashboard?.settings.closer_enabled ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => setShowSetup(!showSetup)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2c2c35] bg-[#16161b] px-3 py-1.5 text-xs text-zinc-200 cursor-pointer"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Closer &amp; Webhook
          </button>
          <button
            type="button"
            onClick={() => setShowSimModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Simulate Customer DM
          </button>
        </div>
      </div>

      {/* Pipeline Counters */}
      <div className="flat-card grid grid-cols-3 lg:grid-cols-6 divide-x divide-[#222228]">
        {[
          { label: "New Leads", val: stats?.new_lead ?? 0, color: "text-white" },
          { label: "Qualifying", val: stats?.qualifying ?? 0, color: "text-sky-300" },
          { label: "Payment Sent", val: stats?.payment_sent ?? 0, color: "text-indigo-300" },
          { label: "Receipt Review", val: stats?.receipt_review ?? 0, color: "text-amber-300" },
          { label: "Paid Closed", val: stats?.paid ?? 0, color: "text-emerald-400" },
          { label: "Close Rate", val: `${stats?.close_rate_pct ?? 0}%`, color: "text-white" },
        ].map((item) => (
          <div key={item.label} className="p-3.5">
            <div className="text-[10px] font-mono uppercase text-zinc-500">{item.label}</div>
            <div className={`text-lg font-bold mt-0.5 tabular-nums ${item.color}`}>
              {item.val}
            </div>
          </div>
        ))}
      </div>

      {/* Collapsible Closer & Webhook Setup */}
      {showSetup && (
        <form onSubmit={handleSaveSetup} className="flat-card p-5 space-y-3">
          <div className="text-sm font-semibold text-white">
            Payment Instructions &amp; Meta Webhook Setup
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Payment Instructions (AI Closer sends this verbatim when buyer is ready to pay)
            </label>
            <textarea
              rows={3}
              value={payInstructions}
              onChange={(e) => setPayInstructions(e.target.value)}
              placeholder="e.g. Pay via Paystack link: https://paystack.com/pay/yourbrand OR Bank Transfer: GTBank 0123456789 (Brand Name)"
              className="flat-input w-full px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">
                Webhook Verify Token (Endpoint: <span className="font-mono">/api/webhooks/meta</span>)
              </label>
              <input
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                className="flat-input w-full px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">
                WhatsApp Phone Number ID (Cloud API)
              </label>
              <input
                value={waPhoneId}
                onChange={(e) => setWaPhoneId(e.target.value)}
                placeholder="109876543210"
                className="flat-input w-full px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">
                Meta Pixel / Dataset ID (CAPI Purchase feedback)
              </label>
              <input
                value={pixelId}
                onChange={(e) => setPixelId(e.target.value)}
                placeholder="Optional for live ROAS optimization"
                className="flat-input w-full px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label className="block text-[11px] text-zinc-400 mb-1">
                Public HTTPS Base URL (ngrok / Cloudflare Tunnel / deployed domain)
              </label>
              <input
                value={publicBaseUrl}
                onChange={(e) => setPublicBaseUrl(e.target.value)}
                placeholder="https://your-domain.com"
                className="flat-input w-full px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="md:col-span-6 flat-surface p-2.5 flex items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0">
                <div className="text-[9px] font-mono uppercase text-zinc-500">
                  Meta Webhook Callback URL
                </div>
                <div className="font-mono text-emerald-300 truncate">
                  {`${(publicBaseUrl || "https://YOUR-PUBLIC-DOMAIN").replace(/\/+$/, "")}/api/webhooks/meta`}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const url = `${(publicBaseUrl || "https://YOUR-PUBLIC-DOMAIN").replace(/\/+$/, "")}/api/webhooks/meta`;
                  await navigator.clipboard.writeText(url);
                  notify("info", "Copied Meta Webhook Callback URL.");
                }}
                className="shrink-0 rounded border border-[#2c2c35] bg-[#111114] px-2 py-1 text-[10px] text-zinc-200 cursor-pointer"
              >
                Copy
              </button>
            </div>
          </div>
          <div className="flat-surface p-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
            <div>
              <span className="text-zinc-200 font-medium">Subscribe in Meta App:</span>{" "}
              Instagram (<span className="font-mono text-zinc-300">messages, messaging_postbacks, messaging_referrals</span>) • WhatsApp (<span className="font-mono text-zinc-300">messages</span>) • Publishing (<span className="font-mono text-zinc-300">instagram_content_publish</span>)
            </div>
            <span className="font-mono text-[10px] text-emerald-400">
              {lastWebhookAt ? `Last ping: ${lastWebhookAt}` : "No webhook ping yet"}
            </span>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSetup}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 cursor-pointer"
            >
              {savingSetup ? "Saving..." : "Save Closer Setup"}
            </button>
          </div>
        </form>
      )}

      {/* Split-Pane Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[540px]">
        {/* Left Thread List */}
        <div className="lg:col-span-4 flat-card flex flex-col overflow-hidden">
          <div className="flex flex-wrap gap-1 p-2.5 border-b border-[#222228] bg-[#0e0e11]">
            {(["ALL", "INSTAGRAM_DM", "WHATSAPP", "RECEIPT_REVIEW", "PAID"] as const).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded px-2 py-1 text-[10px] font-mono cursor-pointer ${
                    filter === f
                      ? "bg-zinc-100 text-zinc-950 font-semibold"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {f === "INSTAGRAM_DM"
                    ? "IG DM"
                    : f === "RECEIPT_REVIEW"
                      ? "RECEIPTS"
                      : f}
                </button>
              )
            )}
          </div>
          <div className="divide-y divide-[#1c1c22] flex-1 overflow-y-auto max-h-[560px]">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                No conversations yet. Click &ldquo;Simulate Customer DM&rdquo; to test the AI Closer live.
              </div>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-3.5 space-y-1.5 transition cursor-pointer ${
                    selectedId === c.id ? "bg-[#1a1a21]" : "hover:bg-[#141418]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {c.customer_handle}
                    </span>
                    <span
                      className={`font-mono text-[9px] px-1.5 py-0.5 rounded border shrink-0 ${STAGE_STYLE[c.stage]}`}
                    >
                      {c.stage.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 line-clamp-1">
                    {c.last_message_preview || "No messages yet"}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span>{c.channel === "WHATSAPP" ? "WA" : "IG DM"}</span>
                    <span>
                      {c.estimated_amount_cents > 0 ? fmtUsd(c.estimated_amount_cents) : ""}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Conversation View */}
        <div className="lg:col-span-8 flat-card flex flex-col overflow-hidden">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center p-10 text-xs text-zinc-500">
              Select a conversation to view the AI Closer transcript or confirm payment.
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#222228] bg-[#0e0e11]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {selected.customer_handle}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      {selected.channel === "WHATSAPP" ? "WhatsApp" : "Instagram DM"}
                    </span>
                    {selected.size_requested && (
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-[#2c2c35] bg-[#16161b] text-zinc-200">
                        Size {selected.size_requested}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 truncate">
                    {selected.ad_name
                      ? `From Ad: ${selected.ad_name}`
                      : selected.product_name
                        ? `Product: ${selected.product_name}`
                        : "Organic / Direct Message"}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selected.stage}
                    onChange={(e) => void handleStageChange(e.target.value as DealStage)}
                    className="flat-input px-2 py-1 text-[11px] font-mono"
                  >
                    <option value="NEW_LEAD">NEW_LEAD</option>
                    <option value="QUALIFYING">QUALIFYING</option>
                    <option value="PAYMENT_SENT">PAYMENT_SENT</option>
                    <option value="RECEIPT_REVIEW">RECEIPT_REVIEW</option>
                    <option value="PAID">PAID</option>
                    <option value="LOST">LOST</option>
                  </select>

                  {selected.stage !== "PAID" && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaidAmount(
                          selected.estimated_amount_cents > 0
                            ? String(selected.estimated_amount_cents / 100)
                            : ""
                        );
                        setShowPaidModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Paid
                    </button>
                  )}
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[400px] bg-[#0b0b0e]">
                {messages.map((m) => {
                  const isCust = m.sender_type === "CUSTOMER";
                  return (
                    <div
                      key={m.id}
                      className={`flex ${isCust ? "justify-start" : "justify-end"}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-lg px-3.5 py-2.5 text-xs space-y-1 border ${
                          isCust
                            ? "bg-[#141418] border-[#27272f] text-zinc-100"
                            : m.sender_type === "AI_CLOSER"
                              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-50"
                              : "bg-[#1e1e26] border-[#34343f] text-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-[10px] font-mono text-zinc-500">
                          <span className="inline-flex items-center gap-1">
                            {m.sender_type === "AI_CLOSER" ? (
                              <Bot className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <User className="h-3 w-3" />
                            )}
                            {m.sender_type}
                          </span>
                          <span>{m.intent_tag}</span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Composer */}
              <div className="p-3 border-t border-[#222228] bg-[#111114] space-y-2">
                <textarea
                  rows={2}
                  value={composer}
                  onChange={(e) => setComposer(e.target.value)}
                  placeholder="Type a reply as You — OR type a customer message and click Sim Customer to test AI Closer..."
                  className="flat-input w-full px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void handleThreadAction("AI_DRAFT")}
                      className="inline-flex items-center gap-1 rounded border border-[#2c2c35] bg-[#16161b] px-2.5 py-1.5 text-[11px] text-zinc-200 cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3 text-emerald-400" />
                      AI Draft
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void handleThreadAction("AI_SEND")}
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-300 cursor-pointer"
                    >
                      <Bot className="h-3 w-3" />
                      AI Auto-Send
                    </button>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={sending || !composer.trim()}
                      onClick={() => void handleThreadAction("CUSTOMER_SIM")}
                      className="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300 disabled:opacity-40 cursor-pointer"
                    >
                      Sim Customer
                    </button>
                    <button
                      type="button"
                      disabled={sending || !composer.trim()}
                      onClick={() => void handleThreadAction("HUMAN")}
                      className="inline-flex items-center gap-1 rounded bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="h-3 w-3" />
                      Send
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Simulate Inbound DM Modal */}
      {showSimModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleSimCreate} className="w-full max-w-md flat-card p-5 space-y-3 border-[#34343f]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Simulate Inbound Customer DM</h2>
              <button type="button" onClick={() => setShowSimModal(false)} className="text-zinc-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select value={simChannel} onChange={(e) => setSimChannel(e.target.value as "INSTAGRAM_DM" | "WHATSAPP")} className="flat-input px-3 py-2 text-xs">
                <option value="INSTAGRAM_DM">Instagram DM</option>
                <option value="WHATSAPP">WhatsApp</option>
              </select>
              <input value={simHandle} onChange={(e) => setSimHandle(e.target.value)} placeholder="@handle or phone" className="flat-input px-3 py-2 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select value={simAdId} onChange={(e) => setSimAdId(e.target.value)} className="flat-input px-3 py-2 text-xs">
                <option value="">Attach Ad (optional)</option>
                {ads.map((a) => (
                  <option key={a.id} value={a.id}>#{a.id} • {a.product_name}</option>
                ))}
              </select>
              <select value={simProdId} onChange={(e) => setSimProdId(e.target.value)} className="flat-input px-3 py-2 text-xs">
                <option value="">Product (optional)</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <textarea rows={3} value={simMsg} onChange={(e) => setSimMsg(e.target.value)} className="flat-input w-full px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowSimModal(false)} className="rounded border border-[#2c2c35] px-3 py-1.5 text-xs text-zinc-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={creatingSim} className="inline-flex items-center gap-1 rounded bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer">
                {creatingSim && <Loader2 className="h-3 w-3 animate-spin" />}
                Send &amp; Auto-Reply
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Paid Modal */}
      {showPaidModal && selected && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmPaid} className="w-full max-w-sm flat-card p-5 space-y-3 border-emerald-500/40">
            <h2 className="text-sm font-semibold text-white">
              Confirm Payment — {selected.customer_handle}
            </h2>
            <p className="text-[11px] text-zinc-400">
              Only confirm after checking your bank alert / Paystack / Stripe receipt. This logs the order, updates true ad ROAS, and sends confirmation.
            </p>
            <input
              type="number"
              step="0.01"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              placeholder="Amount Received ($)"
              className="flat-input w-full px-3 py-2 text-xs"
            />
            <input
              value={paidNotes}
              onChange={(e) => setPaidNotes(e.target.value)}
              placeholder="Reference / notes (optional)"
              className="flat-input w-full px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPaidModal(false)} className="rounded border border-[#2c2c35] px-3 py-1.5 text-xs text-zinc-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={confirmingPaid} className="rounded bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer">
                {confirmingPaid ? "Closing..." : "Mark Paid & Close Deal"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
