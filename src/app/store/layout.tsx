import type { Metadata } from "next";
import { FacebookSdkScript } from "@/components/FacebookSdkScript";
import { StoreCartProvider } from "@/components/StoreCartProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://julzkiddies.com"),
  title: "Julz Kiddies — Fashionable Kids Clothing, Shoes & Essentials",
  description:
    "Discover stylish, comfortable children's clothes, shoes, backpacks, and seasonal drops at Julz Kiddies. Fast doorstep delivery via Terminal Africa.",
};

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#faf8f5] text-stone-900">
      <FacebookSdkScript />
      <StoreCartProvider>{children}</StoreCartProvider>
    </div>
  );
}
