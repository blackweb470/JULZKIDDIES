import { getPublicStorePayload } from "@/lib/db";
import { hydrateProductsFromSupabase } from "@/lib/supabase-products";
import ShopCatalogClient from "./ShopCatalogClient";

export const dynamic = "force-dynamic";

export default async function StoreShopPage() {
  await hydrateProductsFromSupabase();
  const payload = getPublicStorePayload({});
  return (
    <ShopCatalogClient
      initialProducts={payload.products}
      initialCategories={payload.categories}
    />
  );
}
