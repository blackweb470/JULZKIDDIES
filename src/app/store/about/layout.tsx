import type { Metadata } from "next";

const SITE_URL = "https://julzkiddies.com";

export const metadata: Metadata = {
  title: "About Julz Kiddies Store — Egbeda, Lagos Walk-In & Online Boutique",
  description:
    "Visit Julz Kiddies Store at Ogunlana St, Alimosho, Lagos 110110 or order online across Nigeria. Affordable Turkey, US & UK children's clothes, shoes, and school essentials. WhatsApp: 0812 513 5262.",
  alternates: { canonical: `${SITE_URL}/store/about` },
  robots: { index: true, follow: true },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
