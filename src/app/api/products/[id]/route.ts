import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getProductById } from "@/lib/db";
import { pauseActiveAdsForProduct } from "@/lib/meta";
import { deleteStorageFileSafe } from "@/lib/storage";
import {
  deleteProductInSupabase,
  hydrateProductsFromSupabase,
  updateProductInSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

const PatchSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED"]).optional(),
  name: z.string().min(1).max(120).optional(),
  category: z.string().min(1).max(60).optional(),
  price_display: z.string().min(1).max(40).optional(),
  cost_cents: z.number().int().min(0).max(500_000_000).optional(),
  selling_points: z.string().max(600).optional(),
  description: z.string().max(1000).optional(),
  gender: z.enum(["UNISEX", "BOYS", "GIRLS"]).optional(),
  age_group: z.enum(["BABY", "TODDLER", "KIDS", "PRETEEN", "ALL"]).optional(),
  sizes: z.array(z.string()).optional(),
  season_tags: z.array(z.string()).optional(),
  in_stock: z.boolean().optional(),
  is_new_arrival: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  weight_kg: z.number().min(0.1).max(50).optional(),
  care_notes: z.string().max(500).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const productId = Number(id);
  await hydrateProductsFromSupabase(true);
  const existing = getProductById(productId);
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const parsed = PatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const d = parsed.data;
  const nextInStock =
    d.in_stock !== undefined ? (d.in_stock ? 1 : 0) : existing.in_stock === false ? 0 : 1;

  getDb()
    .prepare(
      `
      UPDATE products
      SET status = ?, name = ?, category = ?, price_display = ?, cost_cents = ?, selling_points = ?, description = ?,
          gender = ?, age_group = ?, sizes_json = ?, season_tags_json = ?,
          in_stock = ?, is_new_arrival = ?, is_featured = ?, weight_kg = ?, care_notes = ?
      WHERE id = ?
    `
    )
    .run(
      d.status ?? existing.status,
      d.name ?? existing.name,
      d.category ?? existing.category,
      d.price_display ?? existing.price_display,
      d.cost_cents ?? existing.cost_cents ?? 0,
      d.selling_points ?? existing.selling_points,
      d.description ?? existing.description,
      d.gender ?? existing.gender ?? "UNISEX",
      d.age_group ?? existing.age_group ?? "KIDS",
      JSON.stringify(d.sizes ?? existing.sizes ?? ["2-3Y", "3-4Y", "5-6Y", "7-8Y"]),
      JSON.stringify(d.season_tags ?? existing.season_tags ?? ["EVERYDAY"]),
      nextInStock,
      d.is_new_arrival !== undefined ? (d.is_new_arrival ? 1 : 0) : existing.is_new_arrival === false ? 0 : 1,
      d.is_featured !== undefined ? (d.is_featured ? 1 : 0) : existing.is_featured ? 1 : 0,
      d.weight_kg ?? existing.weight_kg ?? 0.5,
      d.care_notes ?? existing.care_notes ?? "",
      productId
    );

  await updateProductInSupabase(productId, {
    status: d.status ?? existing.status,
    name: d.name ?? existing.name,
    category: d.category ?? existing.category,
    price_display: d.price_display ?? existing.price_display,
    cost_cents: d.cost_cents ?? existing.cost_cents ?? 0,
    selling_points: d.selling_points ?? existing.selling_points,
    description: d.description ?? existing.description,
    gender: d.gender ?? existing.gender ?? "UNISEX",
    age_group: d.age_group ?? existing.age_group ?? "KIDS",
    sizes_json: JSON.stringify(d.sizes ?? existing.sizes ?? ["2-3Y", "3-4Y", "5-6Y", "7-8Y"]),
    season_tags_json: JSON.stringify(d.season_tags ?? existing.season_tags ?? ["EVERYDAY"]),
    in_stock: nextInStock,
    is_new_arrival: d.is_new_arrival !== undefined ? (d.is_new_arrival ? 1 : 0) : existing.is_new_arrival === false ? 0 : 1,
    is_featured: d.is_featured !== undefined ? (d.is_featured ? 1 : 0) : existing.is_featured ? 1 : 0,
    weight_kg: d.weight_kg ?? existing.weight_kg ?? 0.5,
    care_notes: d.care_notes ?? existing.care_notes ?? "",
  });

  // Inventory-aware ad protection: auto-pause active ads when marked out of stock
  let pausedAdsCount = 0;
  if (d.in_stock === false && existing.in_stock !== false) {
    pausedAdsCount = await pauseActiveAdsForProduct(
      productId,
      `${d.name ?? existing.name} marked out of stock`
    );
  }

  return NextResponse.json({
    product: getProductById(productId),
    paused_ads_count: pausedAdsCount,
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const productId = Number(id);
  await hydrateProductsFromSupabase(true);
  const existing = getProductById(productId);
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  await deleteProductInSupabase(productId);
  getDb().prepare("DELETE FROM products WHERE id = ?").run(productId);
  await deleteStorageFileSafe(existing.image_path);
  return NextResponse.json({ ok: true });
}
