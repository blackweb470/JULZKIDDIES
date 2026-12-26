import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getAgentRouting,
  getDb,
  getRawSettings,
  sanitizeSettingsForClient,
} from "@/lib/db";
import { upsertBrandSettingsInSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

const LlmEnum = z.enum(["AUTO", "GEMINI", "CLAUDE", "OPENAI"]);

const UpdateSettingsSchema = z.object({
  brand_name: z.string().min(1).max(120).optional(),
  brand_voice: z.string().max(600).optional(),
  brand_description: z.string().max(1000).optional(),
  brand_primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  whatsapp_number: z.string().max(40).optional(),
  welcome_message: z.string().max(500).optional(),
  execution_mode: z.enum(["SIMULATION", "LIVE"]).optional(),
  operation_mode: z.enum(["AUTOPILOT", "APPROVAL"]).optional(),
  require_ad_approval: z.boolean().optional(),
  autopilot_enabled: z.boolean().optional(),
  autopilot_interval_minutes: z.number().int().min(5).max(1440).optional(),
  currency: z.string().min(3).max(5).optional(),
  max_daily_budget_cents: z.number().int().min(100).max(100_000_00).optional(),
  max_adset_daily_budget_cents: z.number().int().min(100).max(50_000_00).optional(),
  initial_test_budget_cents: z.number().int().min(100).max(50_000_00).optional(),
  max_scale_step_pct: z.number().int().min(5).max(100).optional(),
  min_spend_before_decision_cents: z.number().int().min(100).max(100_000_00).optional(),
  target_cpa_cents: z.number().int().min(10).max(100_000_00).optional(),
  max_cpa_cents: z.number().int().min(10).max(100_000_00).optional(),
  min_ctr_pct: z.number().min(0.1).max(20).optional(),
  max_active_ads: z.number().int().min(1).max(50).optional(),
  default_destination: z
    .enum(["INSTAGRAM_DIRECT", "WHATSAPP", "WEBSITE", "BOTH", "ALL_THREE"])
    .optional(),
  target_countries: z.array(z.string().length(2)).min(1).max(20).optional(),
  age_min: z.number().int().min(18).max(65).optional(),
  age_max: z.number().int().min(18).max(65).optional(),
  genders: z.array(z.number().int().min(1).max(2)).min(1).max(2).optional(),
  gemini_api_key: z.string().optional(),
  clear_gemini_key: z.boolean().optional(),
  gemini_image_model: z.string().min(1).max(120).optional(),
  gemini_video_model: z.string().min(1).max(120).optional(),
  gemini_strategist_model: z.string().min(1).max(120).optional(),
  anthropic_api_key: z.string().optional(),
  clear_anthropic_key: z.boolean().optional(),
  anthropic_model: z.string().min(1).max(120).optional(),
  openai_api_key: z.string().optional(),
  clear_openai_key: z.boolean().optional(),
  openai_model: z.string().min(1).max(120).optional(),
  higgsfield_api_key: z.string().optional(),
  clear_higgsfield_key: z.boolean().optional(),
  higgsfield_base_url: z.string().min(1).max(200).optional(),
  higgsfield_image_model: z.string().min(1).max(160).optional(),
  higgsfield_video_model: z.string().min(1).max(160).optional(),
  meta_ai_api_key: z.string().optional(),
  clear_meta_ai_key: z.boolean().optional(),
  meta_ai_base_url: z.string().min(1).max(200).optional(),
  meta_image_model: z.string().min(1).max(160).optional(),
  meta_video_model: z.string().min(1).max(160).optional(),
  default_image_engine: z.enum(["META_MUSE", "HIGGSFIELD", "NANO_BANANA"]).optional(),
  default_video_engine: z.enum(["META_MUSE", "HIGGSFIELD", "NANO_BANANA"]).optional(),
  agent_routing: z
    .object({
      commander: LlmEnum.optional(),
      trend_scout: LlmEnum.optional(),
      competitor_spy: LlmEnum.optional(),
      creative_director: LlmEnum.optional(),
      ad_critic: LlmEnum.optional(),
      media_buyer: LlmEnum.optional(),
    })
    .optional(),
  meta_access_token: z.string().optional(),
  clear_meta_token: z.boolean().optional(),
  meta_ad_account_id: z.string().max(80).optional(),
  meta_page_id: z.string().max(80).optional(),
  meta_instagram_user_id: z.string().max(80).optional(),
  meta_api_version: z.string().regex(/^v\d+\.\d+$/).optional(),
  closer_enabled: z.boolean().optional(),
  closer_payment_instructions: z.string().max(1500).optional(),
  meta_webhook_verify_token: z.string().max(120).optional(),
  meta_whatsapp_phone_number_id: z.string().max(80).optional(),
  meta_pixel_id: z.string().max(80).optional(),
  organic_autopilot_enabled: z.boolean().optional(),
  organic_posts_per_day: z.number().int().min(1).max(5).optional(),
  organic_post_hour_utc: z.number().int().min(0).max(23).optional(),
  public_base_url: z.string().max(240).optional(),
  supabase_url: z.string().max(240).optional(),
  supabase_anon_key: z.string().optional(),
  clear_supabase_anon_key: z.boolean().optional(),
  supabase_service_role_key: z.string().optional(),
  clear_supabase_service_key: z.boolean().optional(),
  tship_api_key: z.string().optional(),
  clear_tship_key: z.boolean().optional(),
  tship_mode: z.enum(["SANDBOX", "LIVE"]).optional(),
  tship_pickup_address_id: z.string().max(120).optional(),
  tship_packaging_id: z.string().max(120).optional(),
  store_pickup_name: z.string().max(120).optional(),
  store_pickup_email: z.string().max(120).optional(),
  store_pickup_phone: z.string().max(40).optional(),
  store_pickup_line1: z.string().max(200).optional(),
  store_pickup_city: z.string().max(80).optional(),
  store_pickup_state: z.string().max(80).optional(),
  store_pickup_country: z.string().max(4).optional(),
  store_pickup_zip: z.string().max(20).optional(),
  support_email: z.string().max(120).optional(),
  store_address: z.string().max(300).optional(),
  store_hours: z.string().max(120).optional(),
  instagram_url: z.string().max(240).optional(),
  facebook_url: z.string().max(240).optional(),
  tiktok_url: z.string().max(240).optional(),
  paystack_secret_key: z.string().optional(),
  clear_paystack_key: z.boolean().optional(),
  paystack_public_key: z.string().max(160).optional(),
});

export async function GET() {
  return NextResponse.json({ settings: sanitizeSettingsForClient() });
}

function nextSecret(
  clearFlag: boolean | undefined,
  incoming: string | undefined,
  current: string | null
): string | null {
  if (clearFlag) return null;
  if (incoming && incoming.trim().length > 0) return incoming.trim();
  return current;
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = UpdateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const current = getRawSettings();
    const db = getDb();

    if (d.autopilot_enabled === true && current.kill_switch_active === 1) {
      return NextResponse.json(
        { error: "Cannot enable autopilot while the Emergency Kill Switch is active." },
        { status: 400 }
      );
    }

    const nextAgeMin = d.age_min ?? current.age_min;
    const nextAgeMax = d.age_max ?? current.age_max;
    if (nextAgeMin > nextAgeMax) {
      return NextResponse.json(
        { error: "Minimum age cannot exceed maximum age." },
        { status: 400 }
      );
    }

    const mergedRouting = d.agent_routing
      ? { ...getAgentRouting(current), ...d.agent_routing }
      : getAgentRouting(current);

    db.prepare(
      `
      UPDATE brand_settings SET
        brand_name = ?,
        brand_voice = ?,
        brand_description = ?,
        brand_primary_color = ?,
        whatsapp_number = ?,
        welcome_message = ?,
        execution_mode = ?,
        operation_mode = ?,
        require_ad_approval = ?,
        autopilot_enabled = ?,
        autopilot_interval_minutes = ?,
        currency = ?,
        max_daily_budget_cents = ?,
        max_adset_daily_budget_cents = ?,
        initial_test_budget_cents = ?,
        max_scale_step_pct = ?,
        min_spend_before_decision_cents = ?,
        target_cpa_cents = ?,
        max_cpa_cents = ?,
        min_ctr_pct = ?,
        max_active_ads = ?,
        default_destination = ?,
        target_countries_json = ?,
        age_min = ?,
        age_max = ?,
        genders_json = ?,
        gemini_api_key = ?,
        gemini_image_model = ?,
        gemini_video_model = ?,
        gemini_strategist_model = ?,
        anthropic_api_key = ?,
        anthropic_model = ?,
        openai_api_key = ?,
        openai_model = ?,
        higgsfield_api_key = ?,
        higgsfield_base_url = ?,
        higgsfield_image_model = ?,
        higgsfield_video_model = ?,
        meta_ai_api_key = ?,
        meta_ai_base_url = ?,
        meta_image_model = ?,
        meta_video_model = ?,
        default_image_engine = ?,
        default_video_engine = ?,
        agent_routing_json = ?,
        meta_access_token = ?,
        meta_ad_account_id = ?,
        meta_page_id = ?,
        meta_instagram_user_id = ?,
        meta_api_version = ?,
        closer_enabled = ?,
        closer_payment_instructions = ?,
        meta_webhook_verify_token = ?,
        meta_whatsapp_phone_number_id = ?,
        meta_pixel_id = ?,
        organic_autopilot_enabled = ?,
        organic_posts_per_day = ?,
        organic_post_hour_utc = ?,
        public_base_url = ?,
        supabase_url = ?,
        supabase_anon_key = ?,
        supabase_service_role_key = ?,
        tship_api_key = ?,
        tship_mode = ?,
        tship_pickup_address_id = ?,
        tship_packaging_id = ?,
        store_pickup_name = ?,
        store_pickup_email = ?,
        store_pickup_phone = ?,
        store_pickup_line1 = ?,
        store_pickup_city = ?,
        store_pickup_state = ?,
        store_pickup_country = ?,
        store_pickup_zip = ?,
        support_email = ?,
        store_address = ?,
        store_hours = ?,
        instagram_url = ?,
        facebook_url = ?,
        tiktok_url = ?,
        paystack_secret_key = ?,
        paystack_public_key = ?,
        updated_at = datetime('now')
      WHERE id = 1
    `
    ).run(
      d.brand_name ?? current.brand_name,
      d.brand_voice ?? current.brand_voice,
      d.brand_description ?? current.brand_description,
      d.brand_primary_color ?? current.brand_primary_color,
      d.whatsapp_number ?? current.whatsapp_number ?? "",
      d.welcome_message ?? current.welcome_message,
      d.execution_mode ?? current.execution_mode,
      d.operation_mode ?? current.operation_mode ?? "APPROVAL",
      d.require_ad_approval !== undefined
        ? d.require_ad_approval
          ? 1
          : 0
        : current.require_ad_approval ?? 1,
      d.autopilot_enabled !== undefined
        ? d.autopilot_enabled
          ? 1
          : 0
        : current.autopilot_enabled,
      d.autopilot_interval_minutes ?? current.autopilot_interval_minutes,
      d.currency ?? current.currency,
      d.max_daily_budget_cents ?? current.max_daily_budget_cents,
      d.max_adset_daily_budget_cents ?? current.max_adset_daily_budget_cents,
      d.initial_test_budget_cents ?? current.initial_test_budget_cents,
      d.max_scale_step_pct ?? current.max_scale_step_pct,
      d.min_spend_before_decision_cents ?? current.min_spend_before_decision_cents,
      d.target_cpa_cents ?? current.target_cpa_cents,
      d.max_cpa_cents ?? current.max_cpa_cents,
      d.min_ctr_pct ?? current.min_ctr_pct,
      d.max_active_ads ?? current.max_active_ads,
      d.default_destination ?? current.default_destination,
      d.target_countries
        ? JSON.stringify(d.target_countries.map((c) => c.toUpperCase()))
        : current.target_countries_json,
      nextAgeMin,
      nextAgeMax,
      d.genders ? JSON.stringify(d.genders) : current.genders_json,
      nextSecret(d.clear_gemini_key, d.gemini_api_key, current.gemini_api_key),
      d.gemini_image_model ?? current.gemini_image_model,
      d.gemini_video_model ?? current.gemini_video_model,
      d.gemini_strategist_model ?? current.gemini_strategist_model,
      nextSecret(d.clear_anthropic_key, d.anthropic_api_key, current.anthropic_api_key),
      d.anthropic_model ?? current.anthropic_model,
      nextSecret(d.clear_openai_key, d.openai_api_key, current.openai_api_key),
      d.openai_model ?? current.openai_model,
      nextSecret(d.clear_higgsfield_key, d.higgsfield_api_key, current.higgsfield_api_key),
      (d.higgsfield_base_url ?? current.higgsfield_base_url).replace(/\/+$/, ""),
      d.higgsfield_image_model ?? current.higgsfield_image_model,
      d.higgsfield_video_model ?? current.higgsfield_video_model,
      nextSecret(d.clear_meta_ai_key, d.meta_ai_api_key, current.meta_ai_api_key),
      (d.meta_ai_base_url ?? current.meta_ai_base_url).replace(/\/+$/, ""),
      d.meta_image_model ?? current.meta_image_model,
      d.meta_video_model ?? current.meta_video_model,
      d.default_image_engine ?? current.default_image_engine,
      d.default_video_engine ?? current.default_video_engine,
      JSON.stringify(mergedRouting),
      nextSecret(d.clear_meta_token, d.meta_access_token, current.meta_access_token),
      d.meta_ad_account_id !== undefined
        ? d.meta_ad_account_id.trim() || null
        : current.meta_ad_account_id,
      d.meta_page_id !== undefined
        ? d.meta_page_id.trim() || null
        : current.meta_page_id,
      d.meta_instagram_user_id !== undefined
        ? d.meta_instagram_user_id.trim() || null
        : current.meta_instagram_user_id,
      d.meta_api_version ?? current.meta_api_version,
      d.closer_enabled !== undefined
        ? d.closer_enabled
          ? 1
          : 0
        : current.closer_enabled,
      d.closer_payment_instructions ?? current.closer_payment_instructions,
      d.meta_webhook_verify_token ?? current.meta_webhook_verify_token,
      d.meta_whatsapp_phone_number_id ?? current.meta_whatsapp_phone_number_id,
      d.meta_pixel_id ?? current.meta_pixel_id,
      d.organic_autopilot_enabled !== undefined
        ? d.organic_autopilot_enabled
          ? 1
          : 0
        : current.organic_autopilot_enabled,
      d.organic_posts_per_day ?? current.organic_posts_per_day,
      d.organic_post_hour_utc ?? current.organic_post_hour_utc,
      d.public_base_url !== undefined
        ? d.public_base_url.trim().replace(/\/+$/, "")
        : current.public_base_url,
      d.supabase_url !== undefined
        ? d.supabase_url.trim().replace(/\/+$/, "")
        : current.supabase_url || "https://slxmckkfvndhlqxaheko.supabase.co",
      nextSecret(d.clear_supabase_anon_key, d.supabase_anon_key, current.supabase_anon_key),
      nextSecret(d.clear_supabase_service_key, d.supabase_service_role_key, current.supabase_service_role_key),
      nextSecret(d.clear_tship_key, d.tship_api_key, current.tship_api_key),
      d.tship_mode ?? current.tship_mode ?? "SANDBOX",
      d.tship_pickup_address_id ?? current.tship_pickup_address_id ?? "",
      d.tship_packaging_id ?? current.tship_packaging_id ?? "",
      d.store_pickup_name ?? current.store_pickup_name ?? "Julz Kiddies Dispatch",
      d.store_pickup_email ?? current.store_pickup_email ?? "orders@julzkiddies.com",
      d.store_pickup_phone ?? current.store_pickup_phone ?? "",
      d.store_pickup_line1 ?? current.store_pickup_line1 ?? "",
      d.store_pickup_city ?? current.store_pickup_city ?? "Ikeja",
      d.store_pickup_state ?? current.store_pickup_state ?? "Lagos",
      d.store_pickup_country ?? current.store_pickup_country ?? "NG",
      d.store_pickup_zip ?? current.store_pickup_zip ?? "100001",
      d.support_email ?? current.support_email ?? "orders@julzkiddies.com",
      d.store_address ?? current.store_address ?? "",
      d.store_hours ?? current.store_hours ?? "Mon–Sat · 9:00 AM – 6:00 PM",
      d.instagram_url ?? current.instagram_url ?? "",
      d.facebook_url ?? current.facebook_url ?? "",
      d.tiktok_url ?? current.tiktok_url ?? "",
      nextSecret(d.clear_paystack_key, d.paystack_secret_key, current.paystack_secret_key),
      d.paystack_public_key ?? current.paystack_public_key ?? ""
    );

    const updated = getRawSettings();
    await upsertBrandSettingsInSupabase({
      brand_name: updated.brand_name,
      brand_voice: updated.brand_voice,
      whatsapp_number: updated.whatsapp_number,
      store_address: updated.store_address,
      store_pickup_line1: updated.store_pickup_line1,
      store_pickup_city: updated.store_pickup_city,
      store_pickup_state: updated.store_pickup_state,
      store_pickup_country: updated.store_pickup_country,
      public_base_url: updated.public_base_url,
      default_destination: updated.default_destination,
      default_image_engine: updated.default_image_engine,
      default_video_engine: updated.default_video_engine,
      anthropic_model: updated.anthropic_model,
      gemini_strategist_model: updated.gemini_strategist_model,
      gemini_video_model: updated.gemini_video_model,
      higgsfield_video_model: updated.higgsfield_video_model,
      autopilot_enabled: updated.autopilot_enabled,
      organic_autopilot_enabled: updated.organic_autopilot_enabled,
      operation_mode: updated.operation_mode,
      execution_mode: updated.execution_mode,
      meta_pixel_id: updated.meta_pixel_id,
    });

    return NextResponse.json({ settings: sanitizeSettingsForClient() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
