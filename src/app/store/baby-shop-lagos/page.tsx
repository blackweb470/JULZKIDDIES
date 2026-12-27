import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin, MessageCircle, ShieldCheck, Truck } from "lucide-react";

const SITE_URL = "https://www.julzkiddies.com";

export const metadata: Metadata = {
  title: "Baby Shop in Egbeda, Iyana Ipaja, Alimosho & Lagos — Walk-In & Online",
  description:
    "Looking for the best baby shop in Egbeda, Iyana Ipaja, Alimosho, or Lagos? Visit Julz Kiddies Store at Ogunlana Bus Stop, off Akowonjo Road, Egbeda for affordable baby clothes (0–24M), toddler & kids outfits, sneakers, and school shoes — with fast Lagos & nationwide delivery.",
  keywords: [
    "baby shop in Egbeda",
    "baby shop in Iyana Ipaja",
    "baby shop in Alimosho",
    "baby shop in Lagos",
    "baby shop Akowonjo",
    "baby clothes shop near me Lagos",
    "newborn clothes Egbeda Lagos",
    "kids clothing store Iyana Ipaja",
    "children shoes Alimosho Lagos",
  ],
  alternates: { canonical: `${SITE_URL}/store/baby-shop-lagos` },
  robots: { index: true, follow: true },
};

const FAQ_ITEMS = [
  {
    q: "Where is Julz Kiddies baby shop located in Egbeda / Alimosho, Lagos?",
    a: "Our walk-in store is at Ogunlana Bus Stop, off Akowonjo Road, Egbeda, Alimosho, Lagos — just a few minutes from Iyana Ipaja, Akowonjo Roundabout, Idimu, Ikotun, and Ikeja.",
  },
  {
    q: "What baby and children items can I buy at Julz Kiddies?",
    a: "We stock newborn and baby wear (0–24 months), toddler sets (2–5 years), boys' and girls' outfits up to age 14, kids' party suits, dresses, jeans, sneakers, sandals, and durable school shoes.",
  },
  {
    q: "Do you deliver to Iyana Ipaja, Alimosho, Lekki, Ikeja, and outside Lagos?",
    a: "Yes! Order directly online at www.julzkiddies.com with Paystack (Bank Transfer, Card, or USSD) and get tracked doorstep delivery across Egbeda, Iyana Ipaja, Ikeja, Lekki, VI, Abuja, Port Harcourt, and all 36 states in Nigeria via Terminal Africa (TShip).",
  },
  {
    q: "Can I ask for sizing help or order on WhatsApp?",
    a: "Yes — message us anytime on WhatsApp at 0812 513 5262 with your baby or child's age and we'll recommend the exact fit right away.",
  },
];

const LOCAL_FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.a,
    },
  })),
};

export default function BabyShopLagosPage() {
  return (
    <div className="bg-[#faf8f5] text-stone-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(LOCAL_FAQ_JSON_LD) }}
      />

      <section className="border-b border-stone-200 bg-[#f3efe9]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-5">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-stone-600">
            Egbeda · Iyana Ipaja · Alimosho · Lagos
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-stone-950 leading-tight">
            Your Trusted Baby &amp; Kids Shop in Egbeda, Iyana Ipaja &amp; Alimosho, Lagos
          </h1>
          <p className="text-sm sm:text-base text-stone-600 max-w-2xl leading-relaxed">
            Whether you&apos;re shopping for newborn essentials (0–24M), everyday toddler outfits, sneakers, school shoes, or celebration wear in Lagos — visit{" "}
            <strong className="text-stone-900">Julz Kiddies Store</strong> at{" "}
            <strong className="text-stone-900">
              Ogunlana Bus Stop, off Akowonjo Road, Egbeda, Lagos
            </strong>{" "}
            or order online for fast doorstep delivery anywhere in Nigeria.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/store/shop?age_group=BABY"
              className="inline-flex items-center gap-2 bg-stone-950 text-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] hover:bg-stone-800"
            >
              Shop Baby (0–24M) <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/store/shop"
              className="inline-flex items-center gap-2 border border-stone-900 bg-white text-stone-950 px-5 py-3 text-xs font-semibold uppercase tracking-[0.1em] hover:bg-stone-100"
            >
              Browse All Kids Wear
            </Link>
            <a
              href="https://wa.me/2348125135262?text=Hello%20Julz%20Kiddies%2C%20I%27m%20looking%20for%20baby%20and%20kids%20items%20in%20Lagos."
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 border border-stone-300 bg-white text-stone-800 px-5 py-3 text-xs font-semibold uppercase tracking-[0.1em] hover:border-stone-900"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
              WhatsApp: 0812 513 5262
            </a>
          </div>
        </div>
      </section>

      {/* Areas We Serve Across Alimosho & Lagos */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <h2 className="text-xl font-semibold text-stone-950">
          Serving Parents Across Alimosho, Lagos &amp; Nationwide
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-stone-200 bg-white p-5 space-y-2">
            <div className="flex items-center gap-2 text-stone-950 font-semibold text-sm">
              <MapPin className="h-4 w-4" /> Walk-In in Egbeda &amp; Akowonjo
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Located right at <strong>Ogunlana Bus Stop, off Akowonjo Road, Egbeda</strong> — quick access for parents coming from <strong>Iyana Ipaja</strong>, <strong>Alimosho</strong>, <strong>Ikotun</strong>, <strong>Idimu</strong>, <strong>Abule Egba</strong>, and <strong>Ikeja</strong>.
            </p>
          </div>
          <div className="border border-stone-200 bg-white p-5 space-y-2">
            <div className="flex items-center gap-2 text-stone-950 font-semibold text-sm">
              <Truck className="h-4 w-4" /> Same-Day &amp; Nationwide Delivery
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Fast Lagos dispatch to Ikeja, Surulere, Yaba, Lekki, Victoria Island, and Ajah — plus tracked 36-state Nigeria delivery via Terminal Africa (TShip).
            </p>
          </div>
          <div className="border border-stone-200 bg-white p-5 space-y-2">
            <div className="flex items-center gap-2 text-stone-950 font-semibold text-sm">
              <ShieldCheck className="h-4 w-4" /> Honest Prices &amp; Paystack Checkout
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Transparent Naira (₦) pricing on every baby outfit, shoe, and school essential. Pay securely via Paystack (Transfer, Card, USSD) or shop in-store.
            </p>
          </div>
        </div>
      </section>

      {/* Parent FAQs */}
      <section className="border-t border-stone-200 bg-white py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <h2 className="text-xl font-semibold text-stone-950">
            Frequently Asked Questions — Baby &amp; Kids Shopping in Lagos
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FAQ_ITEMS.map((item) => (
              <div key={item.q} className="border border-stone-200 bg-[#faf8f5] p-5 space-y-1.5">
                <h3 className="text-sm font-semibold text-stone-950">{item.q}</h3>
                <p className="text-xs text-stone-600 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
