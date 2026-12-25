import type { Metadata } from "next";

const SITE_URL = "https://www.julzkiddies.com";

export const metadata: Metadata = {
  title: "Shop All Kids Clothes, Shoes & Back-to-School",
  description:
    "Browse all in-stock children's clothes, sneakers, school shoes, dresses, jeans, and kids' suits at Julz Kiddies Store Lagos. Filter by age, gender, and category with Naira (₦) pricing.",
  alternates: { canonical: `${SITE_URL}/store/shop` },
  robots: { index: true, follow: true },
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
