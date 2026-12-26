import { NextRequest, NextResponse } from "next/server";
import { getDb, getProductById, listProducts, parsePriceDisplayToCents } from "@/lib/db";
import { saveBuffer } from "@/lib/storage";
import {
  createProductInSupabase,
  hydrateProductsFromSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

export async function GET() {
  await hydrateProductsFromSupabase(true);
  return NextResponse.json({ products: listProducts() });
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const name = String(form.get("name") || "").trim();
    const category = String(form.get("category") || "Clothes").trim();
    const priceDisplay = String(form.get("price_display") || "₦25000").trim();
    const costRaw = String(form.get("cost_display") || form.get("cost_cents") || "").trim();
    const costCents = form.get("cost_cents")
      ? Math.max(0, Math.round(Number(form.get("cost_cents")) || 0))
      : costRaw
        ? parsePriceDisplayToCents(costRaw)
        : Math.round(parsePriceDisplayToCents(priceDisplay) * 0.5);
    const description = String(form.get("description") || "").trim();
    const sellingPoints = String(form.get("selling_points") || "").trim();
    const genderRaw = String(form.get("gender") || "UNISEX").toUpperCase();
    const gender = genderRaw === "BOYS" || genderRaw === "GIRLS" ? genderRaw : "UNISEX";
    const ageGroupRaw = String(form.get("age_group") || "KIDS").toUpperCase();
    const ageGroup = ["BABY", "TODDLER", "KIDS", "PRETEEN", "ALL"].includes(ageGroupRaw)
      ? ageGroupRaw
      : "KIDS";
    const sizesRaw = String(form.get("sizes") || "").trim();
    const sizes = sizesRaw
      ? sizesRaw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : ["2-3Y", "3-4Y", "5-6Y", "7-8Y"];
    const seasonsRaw = String(form.get("season_tags") || "").trim();
    const seasonTags = seasonsRaw
      ? seasonsRaw
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      : ["EVERYDAY"];
    const isNewArrival = String(form.get("is_new_arrival") ?? "true") !== "false" ? 1 : 0;
    const isFeatured = String(form.get("is_featured") ?? "false") === "true" ? 1 : 0;
    const inStock = String(form.get("in_stock") ?? "true") !== "false" ? 1 : 0;
    const weightKg = Math.max(0.1, Number(form.get("weight_kg") || 0.5) || 0.5);
    const careNotes = String(form.get("care_notes") || "").trim();
    const file = form.get("image");

    if (!name) {
      return NextResponse.json({ error: "Product name is required." }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Product photo is required." }, { status: 400 });
    }
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "Image must be under 15 MB." }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const imagePath = await saveBuffer("products", file.name || "garment.png", bytes);

    const rowPayload = {
      name,
      category,
      price_display: priceDisplay,
      cost_cents: costCents,
      description,
      selling_points: sellingPoints,
      image_path: imagePath,
      sizes_json: JSON.stringify(sizes),
      in_stock: inStock,
      gender,
      age_group: ageGroup,
      season_tags_json: JSON.stringify(seasonTags),
      is_new_arrival: isNewArrival,
      is_featured: isFeatured,
      weight_kg: weightKg,
      care_notes: careNotes,
    };

    // Write directly to Supabase Postgres first so Vercel serverless containers never lose products
    const supabaseId = await createProductInSupabase(rowPayload);

    const db = getDb();
    let finalId: number;
    if (supabaseId) {
      db.prepare(
        `
        INSERT OR REPLACE INTO products (
          id, name, category, price_display, cost_cents, description, selling_points, image_path, status,
          sizes_json, in_stock, gender, age_group, season_tags_json,
          is_new_arrival, is_featured, weight_kg, care_notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      ).run(
        supabaseId,
        name,
        category,
        priceDisplay,
        costCents,
        description,
        sellingPoints,
        imagePath,
        JSON.stringify(sizes),
        inStock,
        gender,
        ageGroup,
        JSON.stringify(seasonTags),
        isNewArrival,
        isFeatured,
        weightKg,
        careNotes
      );
      finalId = supabaseId;
    } else {
      const info = db
        .prepare(
          `
          INSERT INTO products (
            name, category, price_display, cost_cents, description, selling_points, image_path, status,
            sizes_json, in_stock, gender, age_group, season_tags_json,
            is_new_arrival, is_featured, weight_kg, care_notes
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          name,
          category,
          priceDisplay,
          costCents,
          description,
          sellingPoints,
          imagePath,
          JSON.stringify(sizes),
          inStock,
          gender,
          ageGroup,
          JSON.stringify(seasonTags),
          isNewArrival,
          isFeatured,
          weightKg,
          careNotes
        );
      finalId = Number(info.lastInsertRowid);
    }

    const product = getProductById(finalId);
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product" },
      { status: 500 }
    );
  }
}
