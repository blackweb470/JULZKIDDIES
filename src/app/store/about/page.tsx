"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Heart, MessageCircle, ShieldCheck, Truck } from "lucide-react";
import {
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  WhatsAppIcon,
} from "@/components/SocialIcons";
import { useStoreCart } from "@/components/StoreCartProvider";

export default function StoreAboutPage() {
  const { store } = useStoreCart();
  const brand = store?.brand;
  const cleanWa = (brand?.whatsapp_number || "").replace(/[^0-9]/g, "");
  const waUrl = cleanWa
    ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(
        `Hi ${brand?.brand_name || "Julz Kiddies"}, I'd love to learn more about your sizing and delivery.`
      )}`
    : null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="space-y-4 border-b border-stone-200 pb-10">
        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-stone-500">
          About Us
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-stone-950">
          {brand?.brand_name || "Julz Kiddies"} — Style Without Breaking the Bank
        </h1>
        <p className="text-base text-stone-600 leading-relaxed max-w-2xl">
          Our story is simple: <strong className="text-stone-900">you don&apos;t have to break the bank when buying clothes for your kids.</strong> We are dealers in all kinds of children&apos;s clothes (Turkey, US &amp; UK), baby wears, footwear, and back-to-school items — curated for comfort, style, and honest everyday prices parents appreciate.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="border border-stone-200 bg-white p-6 space-y-2.5">
          <Heart className="h-5 w-5 text-stone-900" />
          <h2 className="text-sm font-semibold text-stone-900">Kid-First Comfort</h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Every fabric and sole is chosen for softness, breathability, and all-day movement from school mornings to weekend celebrations.
          </p>
        </div>
        <div className="border border-stone-200 bg-white p-6 space-y-2.5">
          <Truck className="h-5 w-5 text-stone-900" />
          <h2 className="text-sm font-semibold text-stone-900">
            Terminal Africa Logistics
          </h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Select your courier and delivery rate right at checkout. Once confirmed, riders pick up directly from our {brand?.store_pickup_city || "Lagos"} hub and deliver straight to your doorstep with live tracking.
          </p>
        </div>
        <div className="border border-stone-200 bg-white p-6 space-y-2.5">
          <ShieldCheck className="h-5 w-5 text-stone-900" />
          <h2 className="text-sm font-semibold text-stone-900">Honest Sizing &amp; Support</h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Kids grow fast. Our team helps double-check age and shoe sizing over WhatsApp or Instagram DM so every order arrives just right.
          </p>
        </div>
      </div>

      {/* Store Contact & Social Links */}
      <div className="border border-stone-200 bg-white p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        <div className="space-y-1.5">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-stone-500">
            Store Location &amp; Hours
          </p>
          <p className="text-sm font-medium text-stone-900">
            {brand?.store_address || `${brand?.store_pickup_city || "Ikeja"}, ${brand?.store_pickup_state || "Lagos"}, Nigeria`}
          </p>
          <p className="text-stone-600">{brand?.store_hours || "Mon–Sat · 9:00 AM – 6:00 PM"}</p>
          {brand?.support_email && (
            <p className="text-stone-600">
              Email:{" "}
              <a href={`mailto:${brand.support_email}`} className="underline underline-offset-4 text-stone-900">
                {brand.support_email}
              </a>
            </p>
          )}
        </div>
        <div className="space-y-3">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-stone-500">
            Follow &amp; Connect
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {brand?.instagram_url && (
              <a
                href={brand.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 border border-stone-200 bg-[#faf8f5] px-3.5 py-2.5 hover:border-stone-900 transition-colors"
              >
                <span className="h-8 w-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-900 shrink-0">
                  <InstagramIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900">Instagram</div>
                  <div className="text-[11px] text-stone-500 truncate">@julz_kiddies</div>
                </div>
              </a>
            )}
            {brand?.tiktok_url && (
              <a
                href={brand.tiktok_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 border border-stone-200 bg-[#faf8f5] px-3.5 py-2.5 hover:border-stone-900 transition-colors"
              >
                <span className="h-8 w-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-900 shrink-0">
                  <TikTokIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900">TikTok</div>
                  <div className="text-[11px] text-stone-500 truncate">@julzkiddies</div>
                </div>
              </a>
            )}
            {brand?.facebook_url && (
              <a
                href={brand.facebook_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 border border-stone-200 bg-[#faf8f5] px-3.5 py-2.5 hover:border-stone-900 transition-colors"
              >
                <span className="h-8 w-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-900 shrink-0">
                  <FacebookIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900">Facebook</div>
                  <div className="text-[11px] text-stone-500 truncate">{brand.brand_name}</div>
                </div>
              </a>
            )}
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 border border-stone-900 bg-stone-900 text-white px-3.5 py-2.5 hover:bg-stone-800 transition-colors"
              >
                <span className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-white shrink-0">
                  <WhatsAppIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold">WhatsApp</div>
                  <div className="text-[11px] text-stone-300 font-mono truncate">
                    {brand?.whatsapp_number}
                  </div>
                </div>
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="border border-stone-200 bg-[#f3efe9] p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-stone-950">Ready to explore?</h2>
          <p className="text-xs text-stone-600">
            Browse clothes, shoes, and seasonal drops across Baby, Toddler, Kids &amp; Preteen sizes.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/store/shop"
            className="inline-flex items-center gap-2 bg-stone-900 text-white px-5 py-2.5 text-xs font-medium uppercase tracking-[0.08em]"
          >
            Shop All <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 border border-stone-900 bg-white text-stone-900 px-5 py-2.5 text-xs font-medium uppercase tracking-[0.08em]"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Chat on WhatsApp
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
