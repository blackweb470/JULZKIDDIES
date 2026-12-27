"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  formatStoreMoney,
  useStoreCart,
} from "@/components/StoreCartProvider";
import {
  AGE_GROUP_OPTIONS,
  SEASON_TAG_OPTIONS,
  type PublicStoreProduct,
} from "@/lib/types";

export default function ShopCatalogClient({
  initialProducts,
  initialCategories,
}: {
  initialProducts: PublicStoreProduct[];
  initialCategories: string[];
}) {
  const { store, addItem } = useStoreCart();
  const currency = store?.brand?.currency || "NGN";

  const [category, setCategory] = useState("ALL");
  const [ageGroup, setAgeGroup] = useState("ALL");
  const [gender, setGender] = useState("ALL");
  const [season, setSeason] = useState("ALL");
  const [search, setSearch] = useState("");
  const [newOnly, setNewOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<"newest" | "price_asc" | "price_desc">("newest");

  const [products, setProducts] = useState<PublicStoreProduct[]>(initialProducts);
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [loading, setLoading] = useState(false);
  const [pickedSize, setPickedSize] = useState<Record<number, string>>({});
  const didInitRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("category")) setCategory(sp.get("category") || "ALL");
    if (sp.get("age_group")) setAgeGroup(sp.get("age_group") || "ALL");
    if (sp.get("gender")) setGender(sp.get("gender") || "ALL");
    if (sp.get("season")) setSeason(sp.get("season") || "ALL");
    if (sp.get("search") || sp.get("q")) setSearch(sp.get("search") || sp.get("q") || "");
    if (sp.get("new") === "1") setNewOnly(true);
  }, []);

  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (category !== "ALL") qs.set("category", category);
        if (ageGroup !== "ALL") qs.set("age_group", ageGroup);
        if (gender !== "ALL") qs.set("gender", gender);
        if (season !== "ALL") qs.set("season", season);
        if (search.trim()) qs.set("search", search.trim());
        if (newOnly) qs.set("new", "1");
        if (inStockOnly) qs.set("in_stock", "1");
        qs.set("sort", sort);

        const res = await fetch(`/api/store?${qs.toString()}`, { cache: "no-store" });
        if (res.ok && active) {
          const json = await res.json();
          setProducts(json.products ?? []);
          setCategories(json.categories ?? []);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [category, ageGroup, gender, season, search, newOnly, inStockOnly, sort]);

  const clearAll = () => {
    setCategory("ALL");
    setAgeGroup("ALL");
    setGender("ALL");
    setSeason("ALL");
    setSearch("");
    setNewOnly(false);
    setInStockOnly(false);
    setSort("newest");
  };

  const hasActiveFilters =
    category !== "ALL" ||
    ageGroup !== "ALL" ||
    gender !== "ALL" ||
    season !== "ALL" ||
    search.trim() !== "" ||
    newOnly ||
    inStockOnly;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
            {store?.brand?.brand_name || "Julz Kiddies"} Collection
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-950 mt-1">
            {newOnly ? "New Arrivals" : "All Products"}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56">
            <Search className="h-3.5 w-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shoes, dresses..."
              className="w-full border border-stone-300 bg-white pl-9 pr-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as "newest" | "price_asc" | "price_desc")}
            className="border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low → High</option>
            <option value="price_desc">Price: High → Low</option>
          </select>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="border border-stone-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-700">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Filter Catalog
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1 text-[11px] text-stone-500 hover:text-stone-950 underline underline-offset-4 cursor-pointer"
            >
              <X className="h-3 w-3" /> Clear All
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[10px] font-mono uppercase text-stone-500 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full border border-stone-200 bg-[#faf8f5] px-2.5 py-2 text-xs"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-stone-500 mb-1">Age Group</label>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value)}
              className="w-full border border-stone-200 bg-[#faf8f5] px-2.5 py-2 text-xs"
            >
              <option value="ALL">All Ages</option>
              {AGE_GROUP_OPTIONS.filter((a) => a.key !== "ALL").map((a) => (
                <option key={a.key} value={a.key}>{a.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-stone-500 mb-1">For</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full border border-stone-200 bg-[#faf8f5] px-2.5 py-2 text-xs"
            >
              <option value="ALL">Boys, Girls &amp; Unisex</option>
              <option value="BOYS">Boys</option>
              <option value="GIRLS">Girls</option>
              <option value="UNISEX">Unisex</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-stone-500 mb-1">Season / Occasion</label>
            <select
              value={season}
              onChange={(e) => setSeason(e.target.value)}
              className="w-full border border-stone-200 bg-[#faf8f5] px-2.5 py-2 text-xs"
            >
              <option value="ALL">All Seasons</option>
              {SEASON_TAG_OPTIONS.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-3 pb-1.5 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} />
              <span>New In</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
              <span>In Stock</span>
            </label>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="text-xs font-mono text-stone-500">
        {loading ? "Filtering collection..." : `${products.length} item(s) found`}
      </div>

      {!loading && products.length === 0 ? (
        <div className="border border-stone-200 bg-white py-20 px-6 text-center space-y-3">
          <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-stone-400">
            Julz Kiddies Store
          </p>
          <p className="text-base font-semibold text-stone-950">
            Available Products Coming Soon
          </p>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Our latest kids&apos; clothes, shoes, and essentials are being added right now. Need something today? Chat with us on WhatsApp at 0812 513 5262.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-2">
            <a
              href="https://wa.me/2348125135262?text=Hello%20Julz%20Kiddies%2C%20I%20want%20to%20check%20available%20stock."
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 bg-stone-950 text-white text-xs uppercase tracking-[0.08em] hover:bg-stone-800"
            >
              Chat on WhatsApp
            </a>
            <button
              type="button"
              onClick={clearAll}
              className="px-4 py-2 border border-stone-300 text-xs uppercase tracking-[0.08em] text-stone-700 hover:border-stone-900 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
          {products.map((product) => {
            const activeSize = pickedSize[product.id] || product.sizes[0] || "5-6Y";
            return (
              <article key={product.id} className="flex flex-col group">
                <Link
                  href={`/store/${product.id}`}
                  className="block aspect-[3/4] bg-white border border-stone-200 overflow-hidden relative"
                >
                  <img
                    src={`/api/media/${product.image_path}`}
                    alt={product.name}
                    className="w-full h-full object-contain p-2 group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  {product.is_new_arrival && (
                    <span className="absolute top-2.5 left-2.5 bg-white border border-stone-300 px-2 py-0.5 text-[10px] font-mono uppercase text-stone-800">
                      New In
                    </span>
                  )}
                  {!product.in_stock && (
                    <span className="absolute top-2.5 right-2.5 bg-stone-900 text-white px-2 py-0.5 text-[10px] font-mono uppercase">
                      Sold Out
                    </span>
                  )}
                </Link>
                <div className="pt-3 space-y-2 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/store/${product.id}`}
                      className="text-sm font-medium text-stone-900 hover:underline leading-snug"
                    >
                      {product.name}
                    </Link>
                    <span className="text-xs font-mono text-stone-900 shrink-0 pt-0.5">
                      {product.price_cents > 0
                        ? formatStoreMoney(product.price_cents, currency)
                        : product.price_display}
                    </span>
                  </div>
                  <p className="text-[11px] uppercase tracking-[0.06em] text-stone-500">
                    {product.category} · {product.gender} · {product.age_group}
                  </p>
                  <div className="mt-auto pt-1 space-y-2">
                    <div className="flex flex-wrap gap-1">
                      {product.sizes.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setPickedSize((prev) => ({ ...prev, [product.id]: s }))}
                          className={`px-2 py-1 text-[10px] font-mono border cursor-pointer ${
                            activeSize === s
                              ? "bg-stone-900 text-white border-stone-900"
                              : "bg-white text-stone-600 border-stone-200 hover:border-stone-900"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={!product.in_stock}
                      onClick={() =>
                        addItem({
                          product_id: product.id,
                          product_name: product.name,
                          image_path: product.image_path,
                          price_display: product.price_display,
                          price_cents: product.price_cents,
                          size: activeSize,
                        })
                      }
                      className="w-full py-2 border border-stone-900 bg-white text-stone-900 text-[11px] font-medium uppercase tracking-[0.08em] hover:bg-stone-900 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                    >
                      {product.in_stock ? "Add to Bag" : "Out of Stock"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
