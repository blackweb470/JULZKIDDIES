import type { Metadata } from "next";
import StoreLayout, { metadata as storeMetadata } from "./store/layout";
import StoreHomePage from "./store/page";

export const metadata: Metadata = {
  ...storeMetadata,
  alternates: {
    canonical: "https://www.julzkiddies.com/",
  },
  openGraph: {
    ...(storeMetadata.openGraph ?? {}),
    url: "https://www.julzkiddies.com/",
  },
};

export default function HomePage() {
  return (
    <StoreLayout>
      <StoreHomePage />
    </StoreLayout>
  );
}
