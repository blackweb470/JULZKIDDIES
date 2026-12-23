import { NextRequest, NextResponse } from "next/server";
import { createKidModel, listKidModels, logProjectMemory } from "@/lib/db";
import { saveBuffer } from "@/lib/storage";
import type { ProductGender } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ models: listKidModels() });
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const name = String(form.get("name") || "").trim();
    const ageRange = String(form.get("age_range") || "5-6Y").trim();
    const genderRaw = String(form.get("gender") || "UNISEX").toUpperCase();
    const gender: ProductGender =
      genderRaw === "BOYS" || genderRaw === "GIRLS" ? genderRaw : "UNISEX";
    const notes = String(form.get("notes") || "").trim();
    const file = form.get("image");

    if (!name) {
      return NextResponse.json({ error: "Model name is required." }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Reference photo is required." }, { status: 400 });
    }
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "Image must be under 15 MB." }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const imagePath = await saveBuffer("models", file.name || "kid-model.png", bytes);
    const model = createKidModel({
      name,
      age_range: ageRange,
      gender,
      notes,
      image_path: imagePath,
    });

    logProjectMemory({
      category: "BRAND_FACT",
      title: `Added Brand Kid Model: ${model.name}`,
      detail: `Age range: ${model.age_range}, gender: ${model.gender}. AI will ground future lookbooks to this uploaded photo.`,
    });

    return NextResponse.json({ model }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save kid model" },
      { status: 500 }
    );
  }
}
