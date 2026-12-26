import { NextRequest, NextResponse } from "next/server";
import { getPublicProductById } from "@/lib/db";
import { hydrateProductsFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }
  await hydrateProductsFromSupabase();
  const product = getPublicProductById(numId);
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ product });
}
