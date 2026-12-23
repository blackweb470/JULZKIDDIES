"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  ExternalLink,
  Link2,
  Loader2,
  Radar,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import {
  UGC_CONTENT_TYPES,
  type KidModel,
  type MediaEngine,
  type Product,
  type ProductGender,
  type ReferenceSample,
  type UgcContentType,
} from "@/lib/types";

export default function MoodboardPage() {
  const { notify, refresh, dashboard } = useShell();
  const [samples, setSamples] = useState<ReferenceSample[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [filter, setFilter] = useState<"ALL" | UgcContentType>("ALL");
  const [scouting, setScouting] = useState(false);

  const [pinUrl, setPinUrl] = useState("");
  const [pinTitle, setPinTitle] = useState("");
  const [pinType, setPinType] = useState<UgcContentType>("MIRROR_TRY_ON");
  const [pinNotes, setPinNotes] = useState("");
  const [importing, setImporting] = useState(false);

  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadType, setUploadType] = useState<UgcContentType>("STREET_CANDID");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [shootSampleId, setShootSampleId] = useState<number | null>(null);

  // Brand Kid Models state
  const [kidModels, setKidModels] = useState<KidModel[]>([]);
  const [kmName, setKmName] = useState("");
  const [kmAge, setKmAge] = useState("5-6Y");
  const [kmGender, setKmGender] = useState<ProductGender>("UNISEX");
  const [kmNotes, setKmNotes] = useState("");
  const [kmFile, setKmFile] = useState<File | null>(null);
  const [kmSaving, setKmSaving] = useState(false);

  const loadData = useCallback(async () => {
    const [mRes, pRes, kmRes] = await Promise.all([
      fetch("/api/moodboard", { cache: "no-store" }),
      fetch("/api/products", { cache: "no-store" }),
      fetch("/api/models", { cache: "no-store" }),
    ]);
    if (mRes.ok) {
      const mData = await mRes.json();
      setSamples(mData.samples ?? []);
    }
    if (pRes.ok) {
      const pData = await pRes.json();
      setProducts(pData.products ?? []);
    }
    if (kmRes.ok) {
      const kmData = await kmRes.json();
      setKidModels(kmData.models ?? []);
    }
  }, []);

  const handleUploadKidModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kmName.trim() || !kmFile) {
      notify("error", "Enter a model name and choose a reference photo.");
      return;
    }
    setKmSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", kmName.trim());
      fd.append("age_range", kmAge.trim());
      fd.append("gender", kmGender);
      fd.append("notes", kmNotes.trim());
      fd.append("image", kmFile);
      const res = await fetch("/api/models", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Kid model upload failed.");
      } else {
        notify("success", `Uploaded brand model "${json.model.name}".`);
        setKmName("");
        setKmNotes("");
        setKmFile(null);
        await loadData();
      }
    } finally {
      setKmSaving(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleImportPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinUrl.trim()) return;
    setImporting(true);
    try {
      const res = await fetch("/api/moodboard/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: pinUrl.trim(),
          ugc_type: pinType,
          title: pinTitle.trim() || undefined,
          notes: pinNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Pinterest import failed.");
      } else {
        notify("success", `Saved Pinterest DNA: "${data.sample.title}"`);
        setPinUrl("");
        setPinTitle("");
        setPinNotes("");
        await loadData();
      }
    } finally {
      setImporting(false);
    }
  };

  const handleUploadRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      notify("error", "Choose a reference image to upload.");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("title", uploadTitle.trim() || uploadFile.name);
      fd.append("ugc_type", uploadType);
      fd.append("image", uploadFile);
      const res = await fetch("/api/moodboard/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Upload failed.");
      } else {
        notify("success", `Extracted Aesthetic DNA for "${data.sample.title}"`);
        setUploadTitle("");
        setUploadFile(null);
        await loadData();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleScoutPinterest = async () => {
    setScouting(true);
    try {
      const res = await fetch("/api/moodboard/scout", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Scout failed.");
      } else {
        notify(
          "success",
          `Pinterest Scout added ${data.samples?.length ?? 0} style reference(s).`
        );
        await loadData();
      }
    } finally {
      setScouting(false);
    }
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/moodboard/${id}`, { method: "DELETE" });
    await loadData();
  };

  const handleShootInStyle = async (
    sample: ReferenceSample,
    engine?: MediaEngine
  ) => {
    if (products.length === 0) {
      notify("error", "Upload a clothing garment in Catalog first.");
      return;
    }
    setShootSampleId(sample.id);
    try {
      const res = await fetch("/api/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: products[0].id,
          format:
            sample.ugc_type === "GRWM_REEL" ||
            sample.ugc_type === "OUTFIT_TRANSITION"
              ? "REEL_VIDEO"
              : "STATIC_IMAGE",
          ugc_type: sample.ugc_type,
          reference_sample_id: sample.id,
          media_engine: engine ?? dashboard?.settings.default_image_engine,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Generation failed.");
      } else {
        notify(
          "success",
          `Generated UGC ad styled after "${sample.title}" (Critic QA: ${data.creative.critic_score}/100).`
        );
        await refresh();
      }
    } finally {
      setShootSampleId(null);
    }
  };

  const filtered = samples.filter((s) =>
    filter === "ALL" ? true : s.ugc_type === filter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Pinterest Moodboard &amp; UGC Styles
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Import Pinterest pins or upload reference shots. Nano Banana 3 &amp; Higgsfield AI match the Aesthetic DNA onto your exact garments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleScoutPinterest()}
          disabled={scouting}
          className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer"
        >
          {scouting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Radar className="h-3.5 w-3.5" />
          )}
          Autonomous Pinterest Scout
        </button>
      </div>

      {/* Brand Kid Models Section */}
      <div className="flat-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Julz Kiddies Brand Kid Models ({kidModels.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Upload your own kid model photos so AI lookbooks &amp; Reels stay grounded to your real brand models instead of inventing faces.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleUploadKidModel} className="grid grid-cols-1 md:grid-cols-6 gap-2.5">
          <input
            value={kmName}
            onChange={(e) => setKmName(e.target.value)}
            placeholder="Model name (e.g. Zara)"
            className="flat-input px-3 py-2 text-xs"
          />
          <input
            value={kmAge}
            onChange={(e) => setKmAge(e.target.value)}
            placeholder="Age (e.g. 5-6Y)"
            className="flat-input px-3 py-2 text-xs"
          />
          <select
            value={kmGender}
            onChange={(e) => setKmGender(e.target.value as ProductGender)}
            className="flat-input px-3 py-2 text-xs"
          >
            <option value="UNISEX">Unisex</option>
            <option value="BOYS">Boys</option>
            <option value="GIRLS">Girls</option>
          </select>
          <input
            value={kmNotes}
            onChange={(e) => setKmNotes(e.target.value)}
            placeholder="Styling notes (optional)"
            className="flat-input px-3 py-2 text-xs"
          />
          <label className="flat-input px-3 py-2 text-xs text-zinc-400 cursor-pointer truncate flex items-center">
            {kmFile ? kmFile.name : "Choose photo..."}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => setKmFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <button
            type="submit"
            disabled={kmSaving}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-50"
          >
            {kmSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Add Model
          </button>
        </form>

        {kidModels.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 pt-1">
            {kidModels.map((m) => (
              <div key={m.id} className="rounded-lg border border-[#222228] bg-[#0e0e12] overflow-hidden">
                <div className="aspect-square bg-zinc-900 overflow-hidden">
                  <img
                    src={`/api/media/${m.image_path}`}
                    alt={m.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2 flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-white truncate">{m.name}</div>
                    <div className="text-[10px] text-zinc-500">{m.age_range} · {m.gender}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/models/${m.id}`, { method: "DELETE" });
                      await loadData();
                    }}
                    className="text-zinc-600 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Importers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleImportPin} className="flat-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Link2 className="h-4 w-4 text-emerald-400" />
            Import from Pinterest URL
          </div>
          <input
            value={pinUrl}
            onChange={(e) => setPinUrl(e.target.value)}
            placeholder="https://www.pinterest.com/pin/..."
            className="flat-input w-full px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={pinTitle}
              onChange={(e) => setPinTitle(e.target.value)}
              placeholder="Optional title"
              className="flat-input px-3 py-2 text-xs"
            />
            <select
              value={pinType}
              onChange={(e) => setPinType(e.target.value as UgcContentType)}
              className="flat-input px-3 py-2 text-xs"
            >
              {UGC_CONTENT_TYPES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <input
              value={pinNotes}
              onChange={(e) => setPinNotes(e.target.value)}
              placeholder="Style notes (e.g. warm mirror selfie, oversized fit)"
              className="flat-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={importing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bookmark className="h-3.5 w-3.5" />}
              Import Pin
            </button>
          </div>
        </form>

        <form onSubmit={handleUploadRef} className="flat-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Upload className="h-4 w-4 text-zinc-300" />
            Upload Inspiration Screenshot
          </div>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-zinc-400 file:mr-3 file:rounded-md file:border file:border-[#2c2c35] file:bg-[#16161b] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-zinc-200 hover:file:bg-[#202028]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Sample name"
              className="flat-input px-3 py-2 text-xs"
            />
            <select
              value={uploadType}
              onChange={(e) => setUploadType(e.target.value as UgcContentType)}
              className="flat-input px-3 py-2 text-xs"
            >
              {UGC_CONTENT_TYPES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#16161b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1f1f27] disabled:opacity-50 cursor-pointer"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              Extract DNA &amp; Save
            </button>
          </div>
        </form>
      </div>

      {/* UGC Content Type Filter */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setFilter("ALL")}
          className={`rounded-md px-3 py-1 text-xs border cursor-pointer ${
            filter === "ALL"
              ? "bg-zinc-100 text-zinc-950 border-zinc-100 font-semibold"
              : "bg-[#111114] text-zinc-400 border-[#222228] hover:text-white"
          }`}
        >
          All ({samples.length})
        </button>
        {UGC_CONTENT_TYPES.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`rounded-md px-3 py-1 text-xs border cursor-pointer ${
              filter === t.key
                ? "bg-zinc-100 text-zinc-950 border-zinc-100 font-semibold"
                : "bg-[#111114] text-zinc-400 border-[#222228] hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Gallery Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((sample) => (
          <div
            key={sample.id}
            className="flat-card overflow-hidden flex flex-col"
          >
            {sample.image_path ? (
              <div className="aspect-[4/3] bg-[#0b0b0e] border-b border-[#222228] overflow-hidden">
                <img
                  src={`/api/media/${sample.image_path}`}
                  alt={sample.title}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="px-4 py-5 bg-[#0e0e12] border-b border-[#222228] flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  {sample.source_type.replace(/_/g, " ")}
                </span>
                <span className="font-mono text-[10px] text-emerald-400">
                  {sample.ugc_type.replace(/_/g, " ")}
                </span>
              </div>
            )}

            <div className="p-4 flex-1 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {sample.title}
                  </h3>
                  <div className="font-mono text-[10px] text-zinc-500 mt-0.5">
                    {sample.ugc_type.replace(/_/g, " ")} • {sample.source_type.replace(/_/g, " ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(sample.id)}
                  className="text-zinc-600 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-2 text-xs text-zinc-400 leading-relaxed">
                <p>{sample.aesthetic_dna}</p>
                {sample.lighting_notes && (
                  <div className="text-[11px]">
                    <span className="text-zinc-200 font-medium">Lighting:</span>{" "}
                    {sample.lighting_notes}
                  </div>
                )}
                {sample.framing_notes && (
                  <div className="text-[11px]">
                    <span className="text-zinc-200 font-medium">Framing:</span>{" "}
                    {sample.framing_notes}
                  </div>
                )}
              </div>

              {sample.source_url && (
                <a
                  href={sample.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-emerald-400 underline underline-offset-2"
                >
                  <ExternalLink className="h-3 w-3" />
                  View Pinterest Source
                </a>
              )}

              <div className="mt-auto pt-3 border-t border-[#222228] flex gap-2">
                <button
                  type="button"
                  disabled={shootSampleId === sample.id}
                  onClick={() => void handleShootInStyle(sample, "NANO_BANANA")}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-zinc-100 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer"
                >
                  {shootSampleId === sample.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  Nano Banana 3
                </button>
                <button
                  type="button"
                  disabled={shootSampleId === sample.id}
                  onClick={() => void handleShootInStyle(sample, "HIGGSFIELD")}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-[#2c2c35] bg-[#16161b] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-[#1f1f27] disabled:opacity-50 cursor-pointer"
                >
                  Higgsfield
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
