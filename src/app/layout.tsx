import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.julzkiddies.com"),
  title: "Julz Kiddies — Baby Shop in Egbeda, Iyana Ipaja, Alimosho & Lagos",
  description:
    "Shop affordable baby clothes (0–24M), newborn wear, kids outfits, sneakers, and school shoes at Julz Kiddies Store — Ogunlana Bus Stop, off Akowonjo Road, Egbeda, Lagos. Nationwide Nigeria delivery.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${jakarta.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen bg-[#09090b] text-zinc-100 antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
