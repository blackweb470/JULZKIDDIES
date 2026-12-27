"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Truck,
} from "lucide-react";
import {
  formatStoreMoney,
  useStoreCart,
} from "@/components/StoreCartProvider";
import { trackStoreEvent } from "@/lib/store-tracking";
import type { PublicStoreProduct } from "@/lib/types";

interface PublicReviewItem {
  id: number;
  customer_name: string;
  rating: number;
  title: string;
  body: string;
  verified_purchase: boolean;
  created_at: string;
}

export default function ProductDetailClient({
  initialProduct,
}: {
  initialProduct: PublicStoreProduct | null;
}) {
  const params = useParams<{ id: string }>();
  const { store, addItem, attributedAdId } = useStoreCart();
  const [product, setProduct] = useState<PublicStoreProduct | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [notFound, setNotFound] = useState(false);

  const [activeImage, setActiveImage] = useState<string | null>(
    initialProduct?.image_path ?? null
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    initialProduct?.sizes?.[0] ?? "5-6Y"
  );
  const [quantity, setQuantity] = useState(1);
  const [openPolicy, setOpenPolicy] = useState<string | null>("CARE");
  const [reviews, setReviews] = useState<PublicReviewItem[]>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [revName, setRevName] = useState("");
  const [revOrderRef, setRevOrderRef] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revBody, setRevBody] = useState("");
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revMsg, setRevMsg] = useState<string | null>(null);

  const loadReviews = async (prodId: number) => {
    try {
      const r = await fetch(`/api/store/reviews?product_id=${prodId}`, { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        setReviews(j.reviews ?? []);
        setAvgRating(Number(j.avg_rating || 0));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await fetch(`/api/store/products/${params.id}`, { cache: "no-store" });
        if (!res.ok) {
          if (active) setNotFound(true);
          return;
        }
        const json = (await res.json()) as { product: PublicStoreProduct };
        if (active && json.product) {
          setProduct(json.product);
          setActiveImage(json.product.image_path);
          setSelectedSize(json.product.sizes[0] || "5-6Y");
          trackStoreEvent({
            eventName: "ViewContent",
            productId: json.product.id,
            valueCents: json.product.price_cents,
            contentIds: [String(json.product.id)],
          });
          void loadReviews(json.product.id);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    if (params.id) void load();
    return () => {
      active = false;
    };
  }, [params.id]);

  const gallery = useMemo(() => {
    if (!product) return [];
    return Array.from(new Set([product.image_path, ...product.gallery_images].filter(Boolean)));
  }, [product]);

  const related = useMemo(() => {
    if (!product || !store) return [];
    return store.products.filter((p) => p.id !== product.id).slice(0, 4);
  }, [product, store]);

  const brand = store?.brand;
  const currency = brand?.currency || "NGN";
  const policies = store?.policies ?? [];

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center text-xs font-mono uppercase tracking-widest text-stone-400">
        Loading piece...
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="text-xl font-semibold text-stone-950">Product not found</h1>
        <Link
          href="/store/shop"
          className="inline-flex items-center gap-2 bg-stone-900 text-white px-5 py-2.5 text-xs font-medium uppercase tracking-[0.08em]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Shop
        </Link>
      </div>
    );
  }

  const cleanWa = (brand?.whatsapp_number || "").replace(/[^0-9]/g, "");
  const waText = encodeURIComponent(
    `Hi ${brand?.brand_name || "Julz Kiddies"}! I want to buy ${quantity}x ${product.name} (Size ${selectedSize}) — ${product.price_display}.${attributedAdId ? ` [Ref Ad: ${attributedAdId}]` : ""}`
  );
  const waUrl = cleanWa ? `https://wa.me/${cleanWa}?text=${waText}` : `https://wa.me/?text=${waText}`;

  const sellingPoints = product.selling_points
    .split(/[•\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-16">
      <Link
        href="/store/shop"
        className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.08em] text-stone-500 hover:text-stone-950"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All Products
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[3/4] bg-white border border-stone-200 overflow-hidden">
            <img
              src={`/api/media/${activeImage || product.image_path}`}
              alt={product.name}
              className="w-full h-full object-contain p-3"
            />
          </div>
          {gallery.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
              {gallery.map((img) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setActiveImage(img)}
                  className={`aspect-[3/4] overflow-hidden border cursor-pointer bg-white ${
                    (activeImage || product.image_path) === img ? "border-stone-900" : "border-stone-200"
                  }`}
                >
                  <img src={`/api/media/${img}`} alt={product.name} className="w-full h-full object-contain p-1" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-2 border-b border-stone-200 pb-6">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-stone-500">
              <span>{product.category}</span>
              <span>·</span>
              <span>{product.gender}</span>
              <span>·</span>
              <span>{product.age_group}</span>
              {product.season_tags.map((tag) => (
                <span key={tag} className="border border-stone-200 bg-white px-1.5 py-0.5 text-stone-700">
                  {tag.replace(/_/g, " ")}
                </span>
              ))}
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-950">
              {product.name}
            </h1>
            <p className="text-lg font-mono text-stone-900 pt-1">
              {product.price_cents > 0 ? formatStoreMoney(product.price_cents, currency) : product.price_display}
            </p>
          </div>

          {product.description && (
            <p className="text-sm text-stone-600 leading-relaxed">{product.description}</p>
          )}

          {sellingPoints.length > 0 && (
            <ul className="space-y-1.5 text-xs text-stone-700 border-l-2 border-stone-900 pl-3.5">
              {sellingPoints.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium uppercase tracking-[0.08em] text-stone-900">Age / Size</span>
              <span className="text-stone-500 font-mono">{selectedSize}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={`min-w-[58px] px-3.5 py-2.5 text-xs font-mono border cursor-pointer ${
                    selectedSize === size
                      ? "bg-stone-900 text-white border-stone-900"
                      : "bg-white text-stone-700 border-stone-300 hover:border-stone-900"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-medium uppercase tracking-[0.08em] text-stone-900">Quantity</span>
            <div className="inline-flex items-center border border-stone-300 bg-white">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="px-3 py-2.5 cursor-pointer">
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-5 text-xs font-mono tabular-nums">{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => Math.min(20, q + 1))} className="px-3 py-2.5 cursor-pointer">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={!product.in_stock}
              onClick={() =>
                addItem(
                  {
                    product_id: product.id,
                    product_name: product.name,
                    image_path: product.image_path,
                    price_display: product.price_display,
                    price_cents: product.price_cents,
                    size: selectedSize,
                  },
                  quantity
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-5 py-3.5 text-xs font-medium uppercase tracking-[0.1em] hover:bg-stone-800 cursor-pointer disabled:opacity-40"
            >
              <ShoppingBag className="h-4 w-4" />
              {product.in_stock ? "Add to Bag" : "Sold Out"}
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 border border-stone-900 bg-white text-stone-900 px-5 py-3.5 text-xs font-medium uppercase tracking-[0.1em] hover:bg-stone-100"
            >
              <MessageCircle className="h-4 w-4" /> Buy Now on WhatsApp
            </a>
            <div className="flex items-center gap-2 text-[11px] text-stone-600 pt-1">
              <Truck className="h-3.5 w-3.5" />
              Est. parcel weight: {product.weight_kg} kg · Courier pickup via Terminal Africa
            </div>
          </div>

          <div className="border-t border-stone-200 divide-y divide-stone-200 pt-2">
            {product.care_notes && (
              <div className="py-3.5">
                <button
                  type="button"
                  onClick={() => setOpenPolicy(openPolicy === "CARE" ? null : "CARE")}
                  className="w-full flex items-center justify-between text-xs font-medium uppercase tracking-[0.06em] cursor-pointer"
                >
                  <span>Fabric &amp; Care Notes</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${openPolicy === "CARE" ? "rotate-180" : ""}`} />
                </button>
                {openPolicy === "CARE" && (
                  <p className="mt-2.5 text-xs text-stone-600 leading-relaxed">{product.care_notes}</p>
                )}
              </div>
            )}
            {policies.map((pol) => {
              const isOpen = openPolicy === String(pol.id);
              return (
                <div key={pol.id} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenPolicy(isOpen ? null : String(pol.id))}
                    className="w-full flex items-center justify-between text-xs font-medium uppercase tracking-[0.06em] cursor-pointer"
                  >
                    <span>{pol.title}</span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-xs text-stone-600 leading-relaxed whitespace-pre-line">{pol.content}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Parent Reviews & VoC */}
      <section className="border-t border-stone-200 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-stone-950">
              Parent Reviews ({reviews.length})
            </h2>
            {reviews.length > 0 && (
              <div className="inline-flex items-center gap-1.5 text-xs font-mono text-stone-700">
                <Star className="h-3.5 w-3.5 fill-stone-900 text-stone-900" />
                {avgRating.toFixed(1)} / 5.0
              </div>
            )}
          </div>
          {reviews.length === 0 ? (
            <p className="text-xs text-stone-500">
              No reviews yet for this piece. Be the first parent to share fit &amp; fabric feedback!
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="border border-stone-200 bg-white p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-stone-900">{r.customer_name}</span>
                      {r.verified_purchase && (
                        <span className="text-[10px] font-mono uppercase tracking-wider bg-stone-100 border border-stone-300 px-1.5 py-0.5 text-stone-700">
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: r.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3 w-3 fill-stone-900 text-stone-900" />
                      ))}
                    </div>
                  </div>
                  {r.title && <p className="text-xs font-medium text-stone-900">{r.title}</p>}
                  <p className="text-xs text-stone-600 leading-relaxed">{r.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!product || !revName.trim() || !revBody.trim()) return;
            setRevSubmitting(true);
            setRevMsg(null);
            try {
              const res = await fetch("/api/store/reviews", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  product_id: product.id,
                  order_ref: revOrderRef.trim(),
                  customer_name: revName.trim(),
                  rating: revRating,
                  title: revTitle.trim(),
                  body: revBody.trim(),
                }),
              });
              const j = await res.json();
              if (!res.ok) {
                setRevMsg(j.error || "Could not submit review.");
              } else {
                setRevName("");
                setRevOrderRef("");
                setRevTitle("");
                setRevBody("");
                setRevRating(5);
                setRevMsg("Thank you! Your review has been published.");
                await loadReviews(product.id);
              }
            } finally {
              setRevSubmitting(false);
            }
          }}
          className="lg:col-span-5 border border-stone-200 bg-white p-5 space-y-3 h-fit"
        >
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-stone-900">
            Write a Review
          </h3>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRevRating(n)}
                className="p-0.5 cursor-pointer"
                aria-label={`Rate ${n} stars`}
              >
                <Star
                  className={`h-4 w-4 ${
                    n <= revRating ? "fill-stone-900 text-stone-900" : "text-stone-300"
                  }`}
                />
              </button>
            ))}
          </div>
          <input
            value={revName}
            onChange={(e) => setRevName(e.target.value)}
            placeholder="Your name"
            required
            className="w-full border border-stone-300 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
          />
          <input
            value={revOrderRef}
            onChange={(e) => setRevOrderRef(e.target.value)}
            placeholder="Order Ref (optional, e.g. JULZ-AB12C for Verified badge)"
            className="w-full border border-stone-300 px-3 py-2 text-xs font-mono text-stone-900 outline-none focus:border-stone-900"
          />
          <input
            value={revTitle}
            onChange={(e) => setRevTitle(e.target.value)}
            placeholder="Short headline (e.g. True to size & soft fabric)"
            className="w-full border border-stone-300 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
          />
          <textarea
            value={revBody}
            onChange={(e) => setRevBody(e.target.value)}
            placeholder="How did it fit your child? How was the fabric quality?"
            rows={3}
            required
            className="w-full border border-stone-300 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
          />
          {revMsg && <p className="text-[11px] text-stone-700">{revMsg}</p>}
          <button
            type="submit"
            disabled={revSubmitting}
            className="w-full bg-stone-900 text-white py-2.5 text-xs font-medium uppercase tracking-[0.08em] cursor-pointer disabled:opacity-50"
          >
            {revSubmitting ? "Publishing..." : "Publish Review"}
          </button>
        </form>
      </section>

      {related.length > 0 && (
        <section className="border-t border-stone-200 pt-12 space-y-6">
          <h2 className="text-lg font-semibold text-stone-950">You May Also Like</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {related.map((p) => (
              <Link key={p.id} href={`/store/${p.id}`} className="group block">
                <div className="aspect-[3/4] bg-white border border-stone-200 overflow-hidden">
                  <img src={`/api/media/${p.image_path}`} alt={p.name} className="w-full h-full object-contain p-2 group-hover:scale-[1.03] transition-transform duration-300" />
                </div>
                <div className="pt-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-stone-900 truncate">{p.name}</span>
                  <span className="font-mono text-stone-600 shrink-0">{p.price_display}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
