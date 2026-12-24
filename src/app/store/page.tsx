"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  MessageCircle,
  Play,
  ShieldCheck,
  Award,
  Truck,
} from "lucide-react";
import {
  formatStoreMoney,
  useStoreCart,
} from "@/components/StoreCartProvider";
import type { PublicStoreProduct } from "@/lib/types";

function ProductMiniCard({
  product,
  currency,
  onQuickAdd,
}: {
  product: PublicStoreProduct;
  currency: string;
  onQuickAdd: (p: PublicStoreProduct) => void;
}) {
  return (
    <article className="group flex flex-col">
      <Link
        href={`/store/${product.id}`}
        className="block aspect-[3/4] bg-white border border-stone-200 overflow-hidden relative"
      >
        <img
          src={`/api/media/${product.image_path}`}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
        {product.is_new_arrival && (
          <span className="absolute top-2.5 left-2.5 bg-white border border-stone-300 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-stone-800">
            New In
          </span>
        )}
      </Link>
      <div className="pt-3 space-y-1.5 flex-1 flex flex-col">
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
          {product.category} · {product.age_group}
        </p>
        <button
          type="button"
          disabled={!product.in_stock}
          onClick={() => onQuickAdd(product)}
          className="mt-auto w-full py-2 border border-stone-300 bg-white text-[11px] font-medium uppercase tracking-[0.08em] text-stone-900 hover:border-stone-900 hover:bg-stone-900 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
        >
          {product.in_stock ? "Quick Add" : "Sold Out"}
        </button>
      </div>
    </article>
  );
}

export default function StoreHomePage() {
  const { store, addItem } = useStoreCart();
  const brand = store?.brand;
  const currency = brand?.currency || "NGN";
  const season = store?.active_season;
  const newArrivals = store?.new_arrivals ?? [];
  const latestArrivals = store?.latest_arrivals ?? [];
  const heroProduct = store?.products?.[0] ?? null;
  const lookbook = store?.lookbook ?? [];

  const cleanWa = (brand?.whatsapp_number || "").replace(/[^0-9]/g, "");
  const waUrl = cleanWa
    ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(
        `Hi ${brand?.brand_name || "Julz Kiddies"}, I need help picking a kids' outfit or size.`
      )}`
    : null;

  const handleQuickAdd = (p: PublicStoreProduct) => {
    addItem({
      product_id: p.id,
      product_name: p.name,
      image_path: p.image_path,
      price_display: p.price_display,
      price_cents: p.price_cents,
      size: p.sizes[0] || "5-6Y",
    });
  };

  return (
    <div className="bg-[#faf8f5] text-stone-900">
      {/* Editorial Boutique Hero */}
      <section className="relative border-b border-stone-200 bg-gradient-to-br from-[#f7f3ec] via-[#faf8f5] to-[#efe8dc] overflow-hidden">
        {/* Subtle Julz Kiddies 7-Color Brand Accent Line */}
        <div className="flex w-full h-1">
          {["#84cc16", "#06b6d4", "#65a30d", "#facc15", "#1d4ed8", "#dc2626", "#a21caf"].map((c) => (
            <div key={c} className="flex-1" style={{ backgroundColor: c }} />
          ))}
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2.5 border border-stone-300 bg-white/80 backdrop-blur-sm px-3.5 py-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-stone-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Egbeda, Lagos · Nationwide Delivery
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[62px] font-semibold tracking-[-0.035em] leading-[1.03] text-stone-950">
              Dressed for Every{" "}
              <span className="italic font-serif font-normal text-stone-700">
                Little Moment.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-stone-600 max-w-xl leading-relaxed">
              Everyday outfits, durable shoes, and standout celebration wear for ages 0–14 — built for play, styled with care, and priced so you never have to break the bank.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/store/shop"
                className="inline-flex items-center gap-2.5 bg-stone-950 text-white px-7 py-3.5 text-xs font-semibold tracking-[0.12em] uppercase hover:bg-stone-800 transition-colors"
              >
                Shop Collection <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href={`https://wa.me/2348125135262?text=${encodeURIComponent("Hello Julz Kiddies! I'd love to check your latest kids' outfits and shoes.")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 border border-stone-900 bg-white text-stone-950 px-6 py-3.5 text-xs font-semibold tracking-[0.1em] uppercase hover:bg-stone-100 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                Order on WhatsApp
              </a>
            </div>

            {/* Trust & Proof Strip */}
            <div className="grid grid-cols-3 gap-4 pt-5 border-t border-stone-200/90 max-w-lg">
              <div>
                <p className="text-xs font-semibold text-stone-950">Ages 0–14</p>
                <p className="text-[11px] text-stone-500 mt-0.5">Baby to pre-teen sizing</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-stone-950">Paystack &amp; TShip</p>
                <p className="text-[11px] text-stone-500 mt-0.5">Tracked Nigeria delivery</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-stone-950">Walk-In Store</p>
                <p className="text-[11px] text-stone-500 mt-0.5">Ogunlana St, Alimosho</p>
              </div>
            </div>
          </div>

          {/* Right Lookbook / Drop Showcase Column */}
          <div className="lg:col-span-5">
            {heroProduct ? (
              <Link
                href={`/store/${heroProduct.id}`}
                className="block border border-stone-300 bg-white group overflow-hidden shadow-[0_20px_50px_-24px_rgba(28,25,23,0.22)]"
              >
                <div className="aspect-[4/5] bg-stone-100 overflow-hidden relative">
                  <img
                    src={`/api/media/${heroProduct.image_path}`}
                    alt={heroProduct.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <span className="absolute top-3.5 left-3.5 bg-white/95 backdrop-blur-sm border border-stone-200 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.16em] text-stone-900">
                    Featured Drop
                  </span>
                </div>
                <div className="px-5 py-4 flex items-center justify-between border-t border-stone-200 bg-white">
                  <div className="min-w-0 pr-3">
                    <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-stone-500">
                      {heroProduct.category} · {heroProduct.age_group}
                    </p>
                    <p className="text-sm font-semibold text-stone-950 truncate mt-0.5">
                      {heroProduct.name}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-stone-950 shrink-0">
                    {heroProduct.price_cents > 0
                      ? formatStoreMoney(heroProduct.price_cents, currency)
                      : heroProduct.price_display}
                  </span>
                </div>
              </Link>
            ) : (
              <div className="border border-stone-300 bg-white shadow-[0_20px_50px_-24px_rgba(28,25,23,0.18)] overflow-hidden">
                <div className="bg-stone-950 text-white px-6 py-8 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-stone-400">
                      Julz Kiddies Lookbook
                    </span>
                    <span className="border border-white/25 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300">
                      Coming Soon
                    </span>
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight leading-snug">
                    Available Products Coming Soon
                  </h2>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    Our fresh kids&apos; collection is being uploaded right now. Want early access or today&apos;s in-store pieces? Message us directly.
                  </p>
                </div>

                <div className="p-6 space-y-4 bg-[#fcfaf7]">
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    {[
                      { title: "Outfits", sub: "0–14 Yrs" },
                      { title: "Footwear", sub: "Sneakers & School" },
                      { title: "Occasion", sub: "Suits & Dresses" },
                    ].map((item) => (
                      <div
                        key={item.title}
                        className="border border-stone-200 bg-white px-2.5 py-3.5"
                      >
                        <p className="text-xs font-semibold text-stone-950">{item.title}</p>
                        <p className="text-[10px] text-stone-500 mt-0.5">{item.sub}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <a
                      href={`https://wa.me/2348125135262?text=${encodeURIComponent("Hello Julz Kiddies, I'd love early access to what's currently available in store!")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-stone-950 text-white px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] hover:bg-stone-800 transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Get First Look
                    </a>
                    <a
                      href="https://www.instagram.com/julz_kiddies/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center border border-stone-300 bg-white px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-800 hover:border-stone-900 transition-colors"
                    >
                      @julz_kiddies
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Shop by Age & Category Tiles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
              Curated Edits
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-950 mt-1">
              Shop by Category &amp; Age
            </h2>
          </div>
          <Link
            href="/store/shop"
            className="text-xs font-medium uppercase tracking-[0.08em] text-stone-700 hover:text-stone-950 underline underline-offset-4"
          >
            View All →
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Clothes", href: "/store/shop?category=Clothes" },
            { label: "Shoes", href: "/store/shop?category=Shoes" },
            { label: "Back to School", href: "/store/shop?season=BACK_TO_SCHOOL" },
            { label: "Baby (0–24M)", href: "/store/shop?age_group=BABY" },
            { label: "Toddler (2–5Y)", href: "/store/shop?age_group=TODDLER" },
            { label: "Kids (5–12Y)", href: "/store/shop?age_group=KIDS" },
          ].map((tile) => (
            <Link
              key={tile.label}
              href={tile.href}
              className="border border-stone-200 bg-white px-4 py-6 text-center hover:border-stone-900 transition-colors"
            >
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-stone-900">
                {tile.label}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* New Arrivals Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 space-y-6">
        <div className="flex items-end justify-between border-b border-stone-200 pb-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
              Just Dropped
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-950 mt-0.5">
              New Arrivals
            </h2>
          </div>
          <Link
            href="/store/shop?new=1"
            className="text-xs font-medium uppercase tracking-[0.08em] text-stone-700 hover:text-stone-950 underline underline-offset-4"
          >
            Shop New In →
          </Link>
        </div>

        {newArrivals.length === 0 ? (
          <div className="border border-stone-200 bg-white py-14 px-6 text-center space-y-2">
            <p className="text-sm font-semibold text-stone-950">
              Available Products Coming Soon
            </p>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Fresh kids&apos; arrivals are on the way. Check back shortly or reach out on WhatsApp (0812 513 5262) to order directly from our Egbeda store.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {newArrivals.slice(0, 4).map((p) => (
              <ProductMiniCard
                key={p.id}
                product={p}
                currency={currency}
                onQuickAdd={handleQuickAdd}
              />
            ))}
          </div>
        )}
      </section>

      {/* Latest Arrivals Strip */}
      {latestArrivals.length > 0 && (
        <section className="border-t border-stone-200 bg-white py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex items-end justify-between border-b border-stone-200 pb-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
                  Fresh Picks
                </p>
                <h2 className="text-2xl font-semibold tracking-tight text-stone-950 mt-0.5">
                  Latest Arrivals
                </h2>
              </div>
              <Link
                href="/store/shop"
                className="text-xs font-medium uppercase tracking-[0.08em] text-stone-700 hover:text-stone-950 underline underline-offset-4"
              >
                Explore All →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {latestArrivals.slice(0, 8).map((p) => (
                <ProductMiniCard
                  key={p.id}
                  product={p}
                  currency={currency}
                  onQuickAdd={handleQuickAdd}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Seen on Instagram & Facebook Lookbook */}
      {lookbook.length > 0 && (
        <section className="border-t border-stone-200 bg-[#f3efe9] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
                  Social Style
                </p>
                <h2 className="text-2xl font-semibold tracking-tight text-stone-950 mt-0.5">
                  Seen on Instagram &amp; Facebook
                </h2>
              </div>
              <span className="text-xs text-stone-600">
                Shop the exact outfits &amp; shoes from our Reels
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {lookbook.map((item) => (
                <Link
                  key={item.id}
                  href={`/store/${item.product_id}`}
                  className="bg-white border border-stone-200 overflow-hidden group flex flex-col"
                >
                  <div className="aspect-[4/5] bg-stone-100 relative overflow-hidden">
                    {item.video_path ? (
                      <>
                        <video
                          src={`/api/media/${item.video_path}`}
                          poster={item.image_path ? `/api/media/${item.image_path}` : undefined}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2.5 right-2.5 h-7 w-7 bg-white border border-stone-200 flex items-center justify-center">
                          <Play className="h-3 w-3 text-stone-900 fill-stone-900" />
                        </span>
                      </>
                    ) : item.image_path ? (
                      <img
                        src={`/api/media/${item.image_path}`}
                        alt={item.product_name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : null}
                  </div>
                  <div className="p-3 border-t border-stone-200">
                    <p className="text-xs font-medium text-stone-900 truncate">
                      {item.product_name}
                    </p>
                    <p className="text-[11px] text-stone-500 line-clamp-1">
                      {item.hook}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Trust & Delivery Bar + About Teaser */}
      <section className="border-t border-stone-200 bg-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="border border-stone-200 bg-[#faf8f5] p-6 space-y-2">
              <Truck className="h-5 w-5 text-stone-900" />
              <h3 className="text-sm font-semibold text-stone-900">
                Terminal Africa Doorstep Delivery
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Pick your preferred courier at checkout. Once confirmed, riders pick up straight from our hub and deliver to your door with tracking.
              </p>
            </div>
            <div className="border border-stone-200 bg-[#faf8f5] p-6 space-y-2">
              <Award className="h-5 w-5 text-stone-900" />
              <h3 className="text-sm font-semibold text-stone-900">
                Kid-Comfort Quality
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Soft breathable fabrics, durable stitching, and easy-to-wear silhouettes built for active days and repeat washes.
              </p>
            </div>
            <div className="border border-stone-200 bg-[#faf8f5] p-6 space-y-2">
              <ShieldCheck className="h-5 w-5 text-stone-900" />
              <h3 className="text-sm font-semibold text-stone-900">
                Sizing Help &amp; Direct Support
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Unsure between sizes? Message us on WhatsApp or Instagram DM for instant sizing guidance before we ship.
              </p>
            </div>
          </div>

          <div className="border border-stone-200 bg-[#f3efe9] p-8 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
                About {brand?.brand_name || "Julz Kiddies"}
              </p>
              <h2 className="text-2xl font-semibold text-stone-950">
                You don&apos;t have to break the bank to dress your kids well
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Every outfit, pair of shoes, and school essential at {brand?.brand_name || "Julz Kiddies"} is chosen to give parents stylish, durable quality at honest everyday prices.
              </p>
            </div>
            <Link
              href="/store/about"
              className="shrink-0 inline-flex items-center gap-2 border border-stone-900 bg-white px-5 py-3 text-xs font-medium uppercase tracking-[0.08em] text-stone-900 hover:bg-stone-900 hover:text-white transition-colors"
            >
              Our Story <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
