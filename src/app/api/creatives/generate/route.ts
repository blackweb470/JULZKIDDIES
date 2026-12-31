import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateAndPersistCreative } from "@/lib/autopilot";
import {
  getDossierById,
  getLatestDossier,
  getProductById,
  getRawSettings,
  getReferenceSampleById,
  listPlaybookRules,
  pickDestination,
} from "@/lib/db";

import { hydrateCoreFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const GenerateSchema = z.object({
  product_id: z.number().int().positive(),
  format: z.enum(["STATIC_IMAGE", "REEL_VIDEO"]).optional(),
  formats: z.array(z.enum(["STATIC_IMAGE", "REEL_VIDEO"])).optional(),
  destination: z.enum(["INSTAGRAM_DIRECT", "WHATSAPP", "WEBSITE"]).optional(),
  custom_direction: z.string().max(400).optional(),
  dossier_id: z.number().int().positive().optional(),
  reference_sample_id: z.number().int().positive().optional(),
  ugc_type: z
    .enum([
      "MIRROR_TRY_ON",
      "STREET_CANDID",
      "GRWM_REEL",
      "UNBOXING",
      "MACRO_FABRIC",
      "BEFORE_AFTER",
      "TESTIMONIAL",
      "OUTFIT_TRANSITION",
    ])
    .optional(),
  media_engine: z.enum(["META_MUSE", "NANO_BANANA", "HIGGSFIELD"]).optional(),
  use_real_reference_media: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    await hydrateCoreFromSupabase();
    const parsed = GenerateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid generation request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const product = getProductById(d.product_id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const settings = getRawSettings();
    const targetFormats = d.formats?.length
      ? d.formats
      : [d.format ?? "STATIC_IMAGE"];
    const destination =
      d.destination ?? pickDestination(settings.default_destination, product.id);
    const dossier = d.dossier_id
      ? getDossierById(d.dossier_id)
      : getLatestDossier();
    const referenceSample = d.reference_sample_id
      ? getReferenceSampleById(d.reference_sample_id)
      : undefined;
    const playbookRules = listPlaybookRules(12);

    const created = [];
    for (const fmt of targetFormats) {
      const creative = await generateAndPersistCreative({
        settings,
        product,
        format: fmt,
        destination,
        customDirection: d.custom_direction,
        dossier,
        playbookRules,
        referenceSample,
        ugcType: d.ugc_type,
        mediaEngine: d.media_engine,
        useRealReferenceMedia: d.use_real_reference_media,
        waitForVeo: false,
      });
      created.push(creative);
    }

    return NextResponse.json(
      { creative: created[0], creatives: created },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Generation failed" },
      { status: 500 }
    );
  }
}
