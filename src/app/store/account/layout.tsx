import type { Metadata } from "next";

const SITE_URL = "https://www.julzkiddies.com";

export const metadata: Metadata = {
  title: "Sign In or Create Account — Order History & Tracking",
  description:
    "Sign in or create your Julz Kiddies Store customer account to view your order history, saved Lagos delivery addresses, and live TShip tracking.",
  alternates: { canonical: `${SITE_URL}/store/account` },
  robots: { index: true, follow: true },
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
