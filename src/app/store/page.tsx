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
          className="w-full h-full object-contain p-2 group-hover:scale-[1.03] transition-transform duration-300"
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
      {/* Seasonal Editorial Hero */}
      <section className="border-b border-stone-200 bg-[#f3efe9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-stone-600">
              {brand?.brand_name || "Julz Kiddies"} · {season?.title || (season?.season_tag || "NEW_SEASON").replace(/_/g, " ")}
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-[-0.03em] leading-[1.06] text-stone-950">
              Style Without Breaking the Bank
            </h1>
            <p className="text-sm sm:text-base text-stone-600 max-w-xl leading-relaxed">
              Stylish, durable kids&apos; clothing, shoes, and everyday essentials in Lagos — curated for comfort and quality parents love.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/store/shop"
                className="inline-flex items-center gap-2 bg-stone-900 text-white px-6 py-3 text-xs font-medium tracking-[0.1em] uppercase hover:bg-stone-800 transition-colors"
              >
                Shop All Products <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/store/shop?new=1"
                className="inline-flex items-center gap-2 border border-stone-900 bg-white text-stone-900 px-5 py-3 text-xs font-medium tracking-[0.1em] uppercase hover:bg-stone-100 transition-colors"
              >
                New Arrivals
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            {heroProduct ? (
              <Link
                href={`/store/${heroProduct.id}`}
                className="block border border-stone-200 bg-white group overflow-hidden"
              >
                <div className="aspect-[4/5] bg-white overflow-hidden">
                  <img
                    src={`/api/media/${heroProduct.image_path}`}
                    alt={heroProduct.name}
                    className="w-full h-full object-contain p-3 group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="px-4 py-3 flex items-center justify-between border-t border-stone-200 text-xs">
                  <span className="font-medium text-stone-900 truncate pr-2">
                    Featured: {heroProduct.name}
                  </span>
                  <span className="font-mono text-stone-700 shrink-0">
                    {heroProduct.price_cents > 0
                      ? formatStoreMoney(heroProduct.price_cents, currency)
                      : heroProduct.price_display}
                  </span>
                </div>
              </Link>
            ) : (
              <div className="aspect-[4/5] border border-stone-200 bg-white flex flex-col items-center justify-center p-10 text-center space-y-3">
                <span className="inline-block border border-stone-900 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.18em] text-stone-900">
                  Coming Soon
                </span>
                <p className="text-lg font-semibold tracking-tight text-stone-950">
                  Available Products Coming Soon
                </p>
                <p className="text-xs text-stone-600 max-w-xs leading-relaxed">
                  Our latest kids&apos; outfits, shoes, and seasonal drops are being uploaded. Message us on WhatsApp for instant stock photos &amp; orders.
                </p>
                <a
                  href={`https://wa.me/2348125135262?text=${encodeURIComponent("Hello Julz Kiddies, I'd love to see what's currently available!")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-2 bg-stone-950 text-white px-4 py-2 text-[11px] font-medium uppercase tracking-[0.08em] hover:bg-stone-800"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Chat on WhatsApp
                </a>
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
                        className="w-full h-full object-contain p-2 group-hover:scale-[1.03] transition-transform duration-300"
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
