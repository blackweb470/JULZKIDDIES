import type { Metadata } from "next";

const SITE_URL = "https://www.julzkiddies.com";

export const metadata: Metadata = {
  title: "About Julz Kiddies Store — Egbeda, Lagos Walk-In & Online Boutique",
  description:
    "Visit Julz Kiddies Store at Ogunlana Bus Stop, off Akowonjo Road, Egbeda, Lagos or order online across Nigeria. Stylish, affordable children's clothes, shoes, and essentials. WhatsApp: 0812 513 5262.",
  alternates: { canonical: `${SITE_URL}/store/about` },
  robots: { index: true, follow: true },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
