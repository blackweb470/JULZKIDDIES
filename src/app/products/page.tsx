"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Loader2,
  Pause,
  Pencil,
  Play,
  Zap,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import {
  AGE_GROUP_OPTIONS,
  KIDS_CATEGORIES,
  SEASON_TAG_OPTIONS,
  type Product,
  type ProductAgeGroup,
  type ProductGender,
  type SeasonTag,
} from "@/lib/types";

export default function ProductsPage() {
  const { notify, refresh } = useShell();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [generatingId, setGeneratingId] = useState<number | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Clothes");
  const [priceDisplay, setPriceDisplay] = useState("₦25000");
  const [costDisplay, setCostDisplay] = useState("₦12000");
  const [gender, setGender] = useState<ProductGender>("UNISEX");
  const [ageGroup, setAgeGroup] = useState<ProductAgeGroup>("KIDS");
  const [sizesText, setSizesText] = useState("5-6Y, 6-7Y, 7-8Y, 8-9Y");
  const [seasonTags, setSeasonTags] = useState<SeasonTag[]>(["EVERYDAY"]);
  const [weightKg, setWeightKg] = useState("0.5");
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [careNotes, setCareNotes] = useState("");
  const [sellingPoints, setSellingPoints] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // Edit product modal state
  const [editing, setEditing] = useState<Product | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("Clothes");
  const [editPrice, setEditPrice] = useState("");
  const [editCost, setEditCost] = useState("");
  const [editGender, setEditGender] = useState<ProductGender>("UNISEX");
  const [editAgeGroup, setEditAgeGroup] = useState<ProductAgeGroup>("KIDS");
  const [editSizes, setEditSizes] = useState("");
  const [editSeasons, setEditSeasons] = useState<SeasonTag[]>(["EVERYDAY"]);
  const [editWeight, setEditWeight] = useState("0.5");
  const [editNewArrival, setEditNewArrival] = useState(true);
  const [editInStock, setEditInStock] = useState(true);
  const [editCare, setEditCare] = useState("");
  const [editSelling, setEditSelling] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditModal = (p: Product) => {
    setEditing(p);
    setEditName(p.name);
    setEditCategory(p.category || "Clothes");
    setEditPrice(p.price_display || "");
    setEditCost(p.cost_cents ? String(Math.round(p.cost_cents / 100)) : "");
    setEditGender(p.gender ?? "UNISEX");
    setEditAgeGroup(p.age_group ?? "KIDS");
    setEditSizes((p.sizes ?? ["2-3Y", "4-5Y", "6-7Y"]).join(", "));
    setEditSeasons(p.season_tags?.length ? p.season_tags : ["EVERYDAY"]);
    setEditWeight(String(p.weight_kg ?? 0.5));
    setEditNewArrival(p.is_new_arrival !== false);
    setEditInStock(p.in_stock !== false);
    setEditCare(p.care_notes || "");
    setEditSelling(p.selling_points || "");
    setEditDesc(p.description || "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const costNum = parseFloat(editCost.replace(/[^0-9.]/g, ""));
      const res = await fetch(`/api/products/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          category: editCategory.trim(),
          price_display: editPrice.trim(),
          cost_cents: Number.isFinite(costNum) && costNum >= 0 ? Math.round(costNum * 100) : 0,
          gender: editGender,
          age_group: editAgeGroup,
          sizes: editSizes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          season_tags: editSeasons.length ? editSeasons : ["EVERYDAY"],
          weight_kg: Math.max(0.1, Number(editWeight) || 0.5),
          is_new_arrival: editNewArrival,
          in_stock: editInStock,
          care_notes: editCare.trim(),
          selling_points: editSelling.trim(),
          description: editDesc.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Could not save garment changes.");
      } else {
        notify(
          "success",
          json.paused_ads_count > 0
            ? `Updated "${editName}" & auto-paused ${json.paused_ads_count} ad(s) due to stock-out.`
            : `Updated "${editName}" — live on /store immediately.`
        );
        setEditing(null);
        await loadProducts();
        await refresh();
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleSeasonTag = (tag: SeasonTag) => {
    setSeasonTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const loadProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleFileChange = (f: File | null) => {
    setFile(f);
    if (f) {
      const url = URL.createObjectURL(f);
      setPreview(url);
    } else {
      setPreview(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !file) {
      notify("error", "Please enter a product name and upload a clothing photo.");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("name", name.trim());
      fd.append("category", category.trim());
      fd.append("price_display", priceDisplay.trim());
      if (costDisplay.trim()) fd.append("cost_display", costDisplay.trim());
      fd.append("gender", gender);
      fd.append("age_group", ageGroup);
      fd.append("sizes", sizesText);
      fd.append("season_tags", seasonTags.length > 0 ? seasonTags.join(",") : "EVERYDAY");
      fd.append("weight_kg", weightKg || "0.5");
      fd.append("is_new_arrival", isNewArrival ? "true" : "false");
      fd.append("care_notes", careNotes.trim());
      fd.append("selling_points", sellingPoints.trim());
      fd.append("description", description.trim());
      fd.append("image", file);

      const res = await fetch("/api/products", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Upload failed.");
      } else {
        notify("success", `Added "${data.product.name}" to your catalog.`);
        setName("");
        setSellingPoints("");
        setDescription("");
        setFile(null);
        setPreview(null);
        await loadProducts();
        await refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGeneratePack = async (product: Product) => {
    setGeneratingId(product.id);
    try {
      const res = await fetch("/api/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: product.id,
          formats: ["STATIC_IMAGE", "REEL_VIDEO"],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "UGC generation failed.");
      } else {
        notify(
          "success",
          `Created Static Photo + 9:16 Reel UGC for "${product.name}". Check UGC Studio!`
        );
        await loadProducts();
        await refresh();
      }
    } finally {
      setGeneratingId(null);
    }
  };

  const handleToggleStatus = async (product: Product) => {
    const next = product.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    const res = await fetch(`/api/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      notify("info", `"${product.name}" is now ${next}.`);
      await loadProducts();
    }
  };

  const handleDelete = async (product: Product) => {
    const res = await fetch(`/api/products/${product.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("info", `Deleted "${product.name}".`);
      await loadProducts();
      await refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Clothing Catalog
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Upload clear reference photos of your garments. Nano Banana Pro uses these exact items to generate realistic UGC try-on photos and Veo 3.1 Reels.
        </p>
      </div>

      {/* Upload Form */}
      <form
        onSubmit={handleSubmit}
        className="flat-card rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-3 gap-5"
      >
        <div className="lg:col-span-1">
          <label className="flex flex-col items-center justify-center h-full min-h-[210px] rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 hover:bg-zinc-900 transition cursor-pointer overflow-hidden relative">
            {preview ? (
              <img
                src={preview}
                alt="Garment preview"
                className="w-full h-full object-contain p-1 absolute inset-0"
              />
            ) : (
              <div className="text-center p-4 space-y-2">
                <Upload className="h-6 w-6 text-emerald-400 mx-auto" />
                <div className="text-xs font-medium text-zinc-200">
                  Upload Garment Photo
                </div>
                <div className="text-[11px] text-zinc-500">
                  Flat-lay, hanger, or mannequin PNG/JPG/WebP
                </div>
              </div>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs text-zinc-400 mb-1">Product Name *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Boxy Heavyweight Acid-Wash Hoodie"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
            >
              {KIDS_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Price (₦ or $)</label>
            <input
              value={priceDisplay}
              onChange={(e) => setPriceDisplay(e.target.value)}
              placeholder="₦25000"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">For (Gender)</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as ProductGender)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
            >
              <option value="UNISEX">Unisex</option>
              <option value="BOYS">Boys</option>
              <option value="GIRLS">Girls</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Age Group</label>
            <select
              value={ageGroup}
              onChange={(e) => {
                const next = e.target.value as ProductAgeGroup;
                setAgeGroup(next);
                const preset = AGE_GROUP_OPTIONS.find((a) => a.key === next);
                if (preset) setSizesText(preset.sizes.join(", "));
              }}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
            >
              {AGE_GROUP_OPTIONS.map((a) => (
                <option key={a.key} value={a.key}>{a.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Sizes (comma-separated)</label>
            <input
              value={sizesText}
              onChange={(e) => setSizesText(e.target.value)}
              placeholder="5-6Y, 6-7Y, 7-8Y"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Parcel Weight (kg — for TShip)</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Cost / COGS (for True Profit)</label>
            <input
              value={costDisplay}
              onChange={(e) => setCostDisplay(e.target.value)}
              placeholder="₦12000"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-zinc-400 mb-1.5">Season / Campaign Tags</label>
            <div className="flex flex-wrap gap-1.5">
              {SEASON_TAG_OPTIONS.map((tag) => (
                <button
                  key={tag.key}
                  type="button"
                  onClick={() => toggleSeasonTag(tag.key)}
                  className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${
                    seasonTags.includes(tag.key)
                      ? "bg-emerald-500 text-zinc-950 border-emerald-500 font-semibold"
                      : "bg-zinc-950 text-zinc-400 border-zinc-700"
                  }`}
                >
                  {tag.label}
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isNewArrival}
                onChange={(e) => setIsNewArrival(e.target.checked)}
              />
              Mark as New Arrival
            </label>
            <input
              value={careNotes}
              onChange={(e) => setCareNotes(e.target.value)}
              placeholder="Care notes (e.g. 100% breathable cotton, gentle cold wash)"
              className="flex-1 min-w-[200px] rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-zinc-400 mb-1">Key Selling Points</label>
            <input
              value={sellingPoints}
              onChange={(e) => setSellingPoints(e.target.value)}
              placeholder="480gsm cotton fleece, dropped shoulder fit, limited batch"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 outline-none"
            />
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional fit notes / vibe (e.g. model wears L for relaxed look)"
              className="flex-1 min-w-[200px] rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 transition disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Save Garment
            </button>
          </div>
        </div>
      </form>

      {/* Product Grid */}
      {loading ? (
        <div className="text-sm text-zinc-400">Loading catalog...</div>
      ) : products.length === 0 ? (
        <div className="flat-card rounded-2xl p-12 text-center text-sm text-zinc-500">
          Your clothing catalog is empty. Upload your first piece above.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((p) => (
            <div
              key={p.id}
              className="flat-card rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-zinc-900 relative overflow-hidden">
                <img
                  src={`/api/media/${p.image_path}`}
                  alt={p.name}
                  className="w-full h-full object-contain p-2"
                />
                <span
                  className={`absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border  ${
                    p.status === "ACTIVE"
                      ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/40"
                      : "bg-zinc-900/80 text-zinc-400 border-zinc-700"
                  }`}
                >
                  {p.status}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white text-sm leading-snug">
                      {p.name}
                    </h3>
                    <span className="text-emerald-400 font-semibold text-sm shrink-0">
                      {p.price_display}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    {p.category} • {p.creative_count ?? 0} UGC assets •{" "}
                    {p.active_ad_count ?? 0} active ads •{" "}
                    <span className={p.in_stock === false ? "text-rose-400 font-semibold" : "text-emerald-400"}>
                      {p.in_stock === false ? "Out of Stock" : "In Stock"}
                    </span>
                  </div>
                  {p.selling_points && (
                    <p className="text-xs text-zinc-500 mt-2 line-clamp-2">
                      {p.selling_points}
                    </p>
                  )}
                </div>

                <div className="mt-auto flex items-center gap-2 pt-2 border-t border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => void handleGeneratePack(p)}
                    disabled={generatingId === p.id}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-white transition disabled:opacity-50 cursor-pointer"
                  >
                    {generatingId === p.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Zap className="h-3.5 w-3.5" />
                    )}
                    {generatingId === p.id
                      ? "Generating..."
                      : "Generate Photo + Reel"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    title="Edit Garment Details & Price"
                    className="rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextInStock = p.in_stock === false;
                      const res = await fetch(`/api/products/${p.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ in_stock: nextInStock }),
                      });
                      const json = await res.json();
                      if (res.ok) {
                        notify(
                          nextInStock ? "success" : "info",
                          !nextInStock && json.paused_ads_count > 0
                            ? `${p.name} marked Out of Stock — auto-paused ${json.paused_ads_count} active ad(s)!`
                            : `${p.name} marked ${nextInStock ? "In Stock" : "Out of Stock"}.`
                        );
                        await loadProducts();
                        await refresh();
                      }
                    }}
                    title="Toggle Stock (auto-pauses active ads on stock-out)"
                    className={`rounded-lg border px-2.5 py-2 text-[10px] font-mono cursor-pointer ${
                      p.in_stock === false
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                        : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    {p.in_stock === false ? "Restock" : "Stock Out"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleStatus(p)}
                    title="Pause/Resume in Autopilot"
                    className="rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                  >
                    {p.status === "ACTIVE" ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(p)}
                    title="Delete Product"
                    className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-500 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Garment Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#111114] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-base font-semibold text-white">Edit Garment</h2>
                <p className="text-[11px] text-zinc-400">
                  Changes update the live Julz Kiddies storefront immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Garment Name</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  {KIDS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Selling Price</label>
                <input
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Cost / COGS (major units)</label>
                <input
                  value={editCost}
                  onChange={(e) => setEditCost(e.target.value)}
                  placeholder="e.g. 12000"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Gender</label>
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value as ProductGender)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  <option value="UNISEX">Unisex</option>
                  <option value="BOYS">Boys</option>
                  <option value="GIRLS">Girls</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Age Group</label>
                <select
                  value={editAgeGroup}
                  onChange={(e) => setEditAgeGroup(e.target.value as ProductAgeGroup)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  {AGE_GROUP_OPTIONS.map((a) => (
                    <option key={a.key} value={a.key}>{a.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Sizes (comma-separated)</label>
                <input
                  value={editSizes}
                  onChange={(e) => setEditSizes(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={editWeight}
                  onChange={(e) => setEditWeight(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">Season Tags</label>
                <div className="flex flex-wrap gap-1.5">
                  {SEASON_TAG_OPTIONS.map((tag) => (
                    <button
                      key={tag.key}
                      type="button"
                      onClick={() =>
                        setEditSeasons((prev) =>
                          prev.includes(tag.key)
                            ? prev.filter((t) => t !== tag.key)
                            : [...prev, tag.key]
                        )
                      }
                      className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${
                        editSeasons.includes(tag.key)
                          ? "bg-emerald-500 text-zinc-950 border-emerald-500 font-semibold"
                          : "bg-zinc-950 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      {tag.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editInStock}
                    onChange={(e) => setEditInStock(e.target.checked)}
                  />
                  In Stock (unchecking auto-pauses active ads)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editNewArrival}
                    onChange={(e) => setEditNewArrival(e.target.checked)}
                  />
                  New Arrival
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">Care Notes</label>
                <input
                  value={editCare}
                  onChange={(e) => setEditCare(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">Key Selling Points</label>
                <input
                  value={editSelling}
                  onChange={(e) => setEditSelling(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">Description</label>
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs text-zinc-300 hover:bg-zinc-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
              >
                {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
