"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clapperboard,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Rocket,
  Sparkles,
  X,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import {
  UGC_CONTENT_TYPES,
  type Creative,
  type CreativeFormat,
  type DestinationType,
  type MediaEngine,
  type Product,
  type ReferenceSample,
  type UgcContentType,
} from "@/lib/types";

export default function CreativesStudioPage() {
  const { notify, refresh, dashboard } = useShell();
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [samples, setSamples] = useState<ReferenceSample[]>([]);
  const [loading, setLoading] = useState(true);
  const [formatFilter, setFormatFilter] = useState<"ALL" | CreativeFormat>("ALL");
  const [launchingId, setLaunchingId] = useState<number | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [genProductId, setGenProductId] = useState<number>(0);
  const [genFormat, setGenFormat] = useState<CreativeFormat>("STATIC_IMAGE");
  const [genDest, setGenDest] = useState<DestinationType>("INSTAGRAM_DIRECT");
  const [genEngine, setGenEngine] = useState<MediaEngine>("HIGGSFIELD");
  const [genUgcType, setGenUgcType] = useState<UgcContentType>("MIRROR_TRY_ON");
  const [genRefId, setGenRefId] = useState<number>(0);
  const [genDirection, setGenDirection] = useState("");
  const [generating, setGenerating] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [cRes, pRes, mRes] = await Promise.all([
        fetch("/api/creatives", { cache: "no-store" }),
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/moodboard", { cache: "no-store" }),
      ]);
      if (cRes.ok) {
        const cData = await cRes.json();
        setCreatives(cData.creatives ?? []);
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        const list = pData.products ?? [];
        setProducts(list);
        if (list.length > 0 && genProductId === 0) setGenProductId(list[0].id);
      }
      if (mRes.ok) {
        const mData = await mRes.json();
        setSamples(mData.samples ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [genProductId]);

  useEffect(() => {
    void loadData();
    const timer = setInterval(() => void loadData(), 10000);
    return () => clearInterval(timer);
  }, [loadData]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genProductId) {
      notify("error", "Upload a clothing product first.");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: genProductId,
          format: genFormat,
          destination: genDest,
          media_engine: genEngine,
          ugc_type: genUgcType,
          reference_sample_id: genRefId > 0 ? genRefId : undefined,
          custom_direction: genDirection.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Failed to generate UGC.");
      } else {
        notify(
          "success",
          data.creative.status === "GENERATING"
            ? `Rendering 9:16 Reel via ${genEngine === "HIGGSFIELD" ? "Higgsfield" : "Veo 3.1"}...`
            : `Created "${data.creative.angle}" (Critic QA: ${data.creative.critic_score ?? "—"}/100).`
        );
        setShowModal(false);
        setGenDirection("");
        await loadData();
        await refresh();
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleLaunch = async (creative: Creative) => {
    setLaunchingId(creative.id);
    try {
      const res = await fetch(`/api/creatives/${creative.id}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          daily_budget_cents: dashboard?.settings.initial_test_budget_cents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Launch blocked by guardrails.");
      } else {
        notify("success", `Launched "${data.ad.name}".`);
        await loadData();
        await refresh();
      }
    } finally {
      setLaunchingId(null);
    }
  };

  const filtered = creatives.filter((c) =>
    formatFilter === "ALL" ? true : c.format === formatFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            UGC Studio
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Generate with Nano Banana 3 / Pro, Veo 3.1, or Higgsfield AI conditioned on Pinterest moodboard samples &amp; audited by Ad Critic.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Create UGC
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        {[
          { key: "ALL", label: `All (${creatives.length})` },
          {
            key: "STATIC_IMAGE",
            label: `Photos (${creatives.filter((c) => c.format === "STATIC_IMAGE").length})`,
          },
          {
            key: "REEL_VIDEO",
            label: `Reels (${creatives.filter((c) => c.format === "REEL_VIDEO").length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFormatFilter(tab.key as "ALL" | CreativeFormat)}
            className={`rounded-md px-3 py-1.5 text-xs border cursor-pointer ${
              formatFilter === tab.key
                ? "bg-zinc-100 text-zinc-950 border-zinc-100 font-semibold"
                : "bg-[#111114] text-zinc-400 border-[#222228] hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-xs text-zinc-500 font-mono">Loading creatives...</div>
      ) : filtered.length === 0 ? (
        <div className="flat-card p-12 text-center text-xs text-zinc-500">
          No creatives yet. Click &ldquo;Create UGC&rdquo; or dispatch agents from Command Center.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <div key={c.id} className="flat-card overflow-hidden flex flex-col">
              {/* Flat Top Meta Bar */}
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#222228] bg-[#0e0e11] text-[10px] font-mono">
                <span className="inline-flex items-center gap-1.5 text-zinc-200">
                  {c.format === "REEL_VIDEO" ? (
                    <Clapperboard className="h-3 w-3 text-amber-400" />
                  ) : (
                    <ImageIcon className="h-3 w-3 text-emerald-400" />
                  )}
                  {c.generation_source.replace(/_/g, " ")}
                </span>
                {c.critic_score !== null && c.critic_score !== undefined && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-500/35 bg-emerald-500/10 text-emerald-300">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    QA {c.critic_score}/100
                  </span>
                )}
              </div>

              <div className="relative bg-[#09090b] aspect-[4/5] overflow-hidden border-b border-[#222228]">
                {c.video_path ? (
                  <video
                    src={`/api/media/${c.video_path}`}
                    poster={c.image_path ? `/api/media/${c.image_path}` : undefined}
                    controls
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : c.image_path ? (
                  <img
                    src={`/api/media/${c.image_path}`}
                    alt={c.hook}
                    className="w-full h-full object-cover"
                  />
                ) : null}

                {c.status === "GENERATING" && (
                  <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-2 text-xs text-amber-300">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Rendering Reel...</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#222228] bg-[#141418] text-[11px] text-zinc-300">
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                  {c.destination === "WHATSAPP"
                    ? "Send WhatsApp message"
                    : "Send Instagram message"}
                </span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {(c.ugc_type || "UGC").replace(/_/g, " ")}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col gap-2.5">
                <div className="text-[11px] font-mono text-zinc-500 flex justify-between gap-2">
                  <span className="text-zinc-300 truncate">{c.angle}</span>
                  <span className="shrink-0">{c.product_name}</span>
                </div>
                <div className="text-sm font-semibold text-white leading-snug">
                  &ldquo;{c.hook}&rdquo;
                </div>
                <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                  {c.primary_text}
                </p>

                {c.reference_sample_title && (
                  <div className="text-[10px] font-mono text-zinc-400 bg-[#16161b] border border-[#27272f] rounded px-2 py-1">
                    Pinterest Ref: {c.reference_sample_title}
                  </div>
                )}

                {c.critic_notes && (
                  <div className="text-[11px] text-zinc-500 border-l-2 border-emerald-500/50 pl-2.5">
                    {c.critic_notes}
                  </div>
                )}

                {c.error_message && (
                  <div className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded p-2">
                    {c.error_message}
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-[#222228] flex items-center justify-between">
                  <span className="font-mono text-[10px] text-zinc-400">
                    {c.status}
                  </span>
                  <button
                    type="button"
                    disabled={c.status !== "READY" || launchingId === c.id}
                    onClick={() => void handleLaunch(c)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-40 cursor-pointer"
                  >
                    {launchingId === c.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Rocket className="h-3.5 w-3.5" />
                    )}
                    {c.status === "LAUNCHED" ? "Launched" : "Launch Ad"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleGenerate}
            className="w-full max-w-lg flat-card p-5 space-y-4 border-[#34343f]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Generate UGC Creative
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Garment</label>
                <select
                  value={genProductId}
                  onChange={(e) => setGenProductId(Number(e.target.value))}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  {products.length === 0 && <option value={0}>No products yet</option>}
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.price_display})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Media Engine</label>
                <select
                  value={genEngine}
                  onChange={(e) => setGenEngine(e.target.value as MediaEngine)}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  <option value="HIGGSFIELD">Higgsfield AI (Primary — Soul / Wan / Kling)</option>
                  <option value="NANO_BANANA">Nano Banana 3 / Pro (+ Veo 3.1 Gemini Fallback)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Format</label>
                <select
                  value={genFormat}
                  onChange={(e) => setGenFormat(e.target.value as CreativeFormat)}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  <option value="STATIC_IMAGE">4:5 Static UGC Photo</option>
                  <option value="REEL_VIDEO">9:16 Vertical Reel</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Destination</label>
                <select
                  value={genDest}
                  onChange={(e) => setGenDest(e.target.value as DestinationType)}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  <option value="INSTAGRAM_DIRECT">Instagram DMs</option>
                  <option value="WHATSAPP">WhatsApp</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">UGC Content Type</label>
                <select
                  value={genUgcType}
                  onChange={(e) => setGenUgcType(e.target.value as UgcContentType)}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  {UGC_CONTENT_TYPES.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Pinterest Reference Sample
                </label>
                <select
                  value={genRefId}
                  onChange={(e) => setGenRefId(Number(e.target.value))}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  <option value={0}>Auto-match latest sample</option>
                  {samples.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">
                Creative Direction (Optional)
              </label>
              <textarea
                rows={2}
                value={genDirection}
                onChange={(e) => setGenDirection(e.target.value)}
                placeholder="e.g. Sunlit afternoon street walk, sharp fit check hook..."
                className="flat-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-[#2c2c35] px-3.5 py-2 text-xs text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={generating || products.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
              >
                {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {generating ? "Running Critic & Render..." : "Generate UGC"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
