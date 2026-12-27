import type { Metadata } from "next";
import { FacebookSdkScript } from "@/components/FacebookSdkScript";
import { StoreCartProvider } from "@/components/StoreCartProvider";

const SITE_URL = "https://www.julzkiddies.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Julz Kiddies — Baby Shop in Egbeda, Iyana Ipaja, Alimosho & Lagos | Kids Clothes & Shoes",
    template: "%s | Julz Kiddies Store Lagos",
  },
  description:
    "Top baby shop in Egbeda, Iyana Ipaja, Alimosho & Lagos. Shop affordable baby clothes (0–24M), newborn essentials, kids outfits, sneakers & school shoes at Ogunlana Bus Stop, off Akowonjo Road. Paystack & nationwide TShip delivery.",
  keywords: [
    "baby shop in Egbeda",
    "baby shop in Iyana Ipaja",
    "baby shop in Alimosho",
    "baby shop in Lagos",
    "baby clothes Lagos",
    "newborn baby clothes Lagos",
    "baby wear Egbeda Akowonjo",
    "kids clothes Lagos",
    "children clothing store Alimosho",
    "kids shoes Egbeda Lagos",
    "affordable baby shop Nigeria",
    "Julz Kiddies Store",
  ],
  alternates: {
    canonical: `${SITE_URL}/store`,
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: `${SITE_URL}/store`,
    siteName: "Julz Kiddies Store",
    title: "Julz Kiddies Store — Fashionable Kids Clothes & Shoes in Lagos, Nigeria",
    description:
      "You don't have to break the bank to dress your kids well. Shop quality children's clothes, shoes & back-to-school essentials with fast Lagos & nationwide delivery.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Julz Kiddies Store — Kids Clothes & Shoes in Lagos",
    description:
      "Stylish, durable children's clothes, sneakers, school shoes & outfits in Lagos, Nigeria. Nationwide TShip delivery & Paystack checkout.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

const STORE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ClothingStore",
      "@id": `${SITE_URL}/#store`,
      name: "Julz Kiddies Store",
      alternateName: "Julz Kiddies",
      url: `${SITE_URL}/store`,
      telephone: "+2348125135262",
      priceRange: "₦₦",
      currenciesAccepted: "NGN",
      paymentAccepted: "Paystack, Bank Transfer, Debit Card, USSD",
      description:
        "Trusted baby shop and children's clothing, shoes, and newborn essentials store at Ogunlana Bus Stop, off Akowonjo Road, Egbeda, serving Iyana Ipaja, Alimosho, Akowonjo, Ikotun, Ikeja, and all of Lagos & Nigeria.",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Ogunlana Bus Stop, off Akowonjo Road, Egbeda",
        addressLocality: "Alimosho, Lagos",
        addressRegion: "Lagos",
        postalCode: "110110",
        addressCountry: "NG",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: 6.5965,
        longitude: 3.2908,
      },
      areaServed: [
        { "@type": "Place", name: "Egbeda, Lagos" },
        { "@type": "Place", name: "Iyana Ipaja, Lagos" },
        { "@type": "Place", name: "Alimosho, Lagos" },
        { "@type": "Place", name: "Akowonjo, Lagos" },
        { "@type": "Place", name: "Ikotun, Lagos" },
        { "@type": "Place", name: "Idimu, Lagos" },
        { "@type": "Place", name: "Abule Egba, Lagos" },
        { "@type": "Place", name: "Ikeja, Lagos" },
        { "@type": "City", name: "Lagos" },
        { "@type": "Country", name: "Nigeria" },
      ],
      sameAs: [
        "https://www.instagram.com/julz_kiddies/",
        "https://www.tiktok.com/@julzkiddies",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/store`,
      name: "Julz Kiddies Store",
      publisher: { "@id": `${SITE_URL}/#store` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/store/shop?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "ItemList",
      "@id": `${SITE_URL}/#sitelinks`,
      name: "Julz Kiddies Store Quick Links",
      itemListElement: [
        {
          "@type": "SiteNavigationElement",
          position: 1,
          name: "Shop All Kids Clothes & Shoes",
          url: `${SITE_URL}/store/shop`,
        },
        {
          "@type": "SiteNavigationElement",
          position: 2,
          name: "Sign In / Customer Account",
          url: `${SITE_URL}/store/account`,
        },
        {
          "@type": "SiteNavigationElement",
          position: 3,
          name: "Track Your Order",
          url: `${SITE_URL}/store/track`,
        },
        {
          "@type": "SiteNavigationElement",
          position: 4,
          name: "About Julz Kiddies (Egbeda, Lagos)",
          url: `${SITE_URL}/store/about`,
        },
      ],
    },
  ],
};

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#faf8f5] text-stone-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STORE_JSON_LD) }}
      />
      <FacebookSdkScript />
      <StoreCartProvider>{children}</StoreCartProvider>
    </div>
  );
}
