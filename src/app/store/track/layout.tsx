import type { Metadata } from "next";

const SITE_URL = "https://www.julzkiddies.com";

export const metadata: Metadata = {
  title: "Track Your Order — Live TShip Delivery Tracking",
  description:
    "Track your Julz Kiddies Store order in real time with Terminal Africa (TShip) nationwide Nigeria delivery updates.",
  alternates: { canonical: `${SITE_URL}/store/track` },
  robots: { index: true, follow: true },
};

export default function TrackLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
