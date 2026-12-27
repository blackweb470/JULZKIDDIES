import { notFound } from "next/navigation";
import { getPublicProductById } from "@/lib/db";
import { hydrateProductsFromSupabase } from "@/lib/supabase-products";
import ProductDetailClient from "./ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function StoreProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) {
    notFound();
  }
  await hydrateProductsFromSupabase();
  const product = getPublicProductById(numId);
  if (!product) {
    notFound();
  }
  return <ProductDetailClient initialProduct={product} />;
}
