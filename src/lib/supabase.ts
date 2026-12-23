import {
  getRawSettings,
  listAbandonedCarts,
  listApprovalQueue,
  listBrandKnowledge,
  listKidModels,
  listOrganicPosts,
  listProductReviews,
  listProducts,
  listProjectMemory,
  listSalesOrders,
  listStoreEvents,
  listStoreOrders,
  listVocInsights,
  logProjectMemory,
  sanitizeSettingsForClient,
} from "./db";
import type { BrandSettingsRow } from "./types";

export const DEFAULT_SUPABASE_URL = "https://slxmckkfvndhlqxaheko.supabase.co";

export interface SupabaseConfig {
  url: string;
  anonKey: string | null;
  serviceRoleKey: string | null;
}

export function getSupabaseConfig(settings?: BrandSettingsRow): SupabaseConfig {
  const s = settings ?? getRawSettings();
  const url = (
    s.supabase_url?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    DEFAULT_SUPABASE_URL
  ).replace(/\/+$/, "");

  const anonKey =
    s.supabase_anon_key?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    null;

  const serviceRoleKey =
    s.supabase_service_role_key?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    null;

  return { url, anonKey, serviceRoleKey };
}

function buildHeaders(apiKey: string, prefer?: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  if (prefer) headers.Prefer = prefer;
  return headers;
}

export async function testSupabaseConnection(settings?: BrandSettingsRow): Promise<{
  ok: boolean;
  provider: string;
  schema_ready: boolean;
  url: string;
  message: string;
}> {
  const cfg = getSupabaseConfig(settings);
  const key = cfg.serviceRoleKey || cfg.anonKey;

  if (!key) {
    return {
      ok: false,
      provider: "SUPABASE",
      schema_ready: false,
      url: cfg.url,
      message: `Project URL ready (${cfg.url}), but no Supabase service_role or anon key is saved yet. Paste your key in Connections → Supabase & TShip.`,
    };
  }

  try {
    const res = await fetch(`${cfg.url}/rest/v1/products?select=id&limit=1`, {
      method: "GET",
      headers: buildHeaders(key),
    });

    if (res.ok) {
      return {
        ok: true,
        provider: "SUPABASE",
        schema_ready: true,
        url: cfg.url,
        message: `Connected to Supabase (${cfg.url}) — Julz Kiddies tables verified and ready to sync.`,
      };
    }

    const bodyText = await res.text();
    if (res.status === 404 || bodyText.includes("relation") || bodyText.includes("PGRST205")) {
      return {
        ok: true,
        provider: "SUPABASE",
        schema_ready: false,
        url: cfg.url,
        message: `Connected to Supabase (${cfg.url}), but tables are not created yet. Run supabase/migrations/001_jyzkiddies_schema.sql in Supabase SQL Editor.`,
      };
    }

    return {
      ok: false,
      provider: "SUPABASE",
      schema_ready: false,
      url: cfg.url,
      message: `Supabase returned HTTP ${res.status}: ${bodyText.slice(0, 160)}`,
    };
  } catch (err) {
    return {
      ok: false,
      provider: "SUPABASE",
      schema_ready: false,
      url: cfg.url,
      message: err instanceof Error ? err.message : "Could not reach Supabase URL.",
    };
  }
}

async function upsertTable(
  url: string,
  serviceKey: string,
  table: string,
  rows: Array<Record<string, unknown>>
): Promise<number> {
  if (rows.length === 0) return 0;
  const res = await fetch(`${url}/rest/v1/${table}?on_conflict=id`, {
    method: "POST",
    headers: buildHeaders(serviceKey, "resolution=merge-duplicates,return=minimal"),
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase sync failed for "${table}" (HTTP ${res.status}): ${text.slice(0, 180)}`);
  }
  return rows.length;
}

export async function syncAllToSupabase(settings?: BrandSettingsRow): Promise<{
  ok: boolean;
  url: string;
  counts: Record<string, number>;
  message: string;
}> {
  const s = settings ?? getRawSettings();
  const cfg = getSupabaseConfig(s);

  if (!cfg.serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required to sync admin tables to Supabase. Add it in Connections → Supabase & TShip."
    );
  }

  const safe = sanitizeSettingsForClient(s);
  const counts: Record<string, number> = {};

  counts.brand_settings = await upsertTable(cfg.url, cfg.serviceRoleKey, "brand_settings", [
    {
      id: 1,
      brand_name: safe.brand_name,
      brand_voice: safe.brand_voice,
      brand_description: safe.brand_description,
      brand_logo_path: safe.brand_logo_path,
      brand_primary_color: safe.brand_primary_color,
      whatsapp_number: safe.whatsapp_number,
      welcome_message: safe.welcome_message,
      execution_mode: safe.execution_mode,
      operation_mode: safe.operation_mode,
      require_ad_approval: safe.require_ad_approval ? 1 : 0,
      autopilot_enabled: safe.autopilot_enabled ? 1 : 0,
      kill_switch_active: safe.kill_switch_active ? 1 : 0,
      currency: safe.currency,
      target_countries_json: JSON.stringify(safe.target_countries),
      age_min: safe.age_min,
      age_max: safe.age_max,
      tship_mode: safe.tship_mode,
      tship_pickup_address_id: safe.tship_pickup_address_id,
      tship_packaging_id: safe.tship_packaging_id,
      store_pickup_name: safe.store_pickup_name,
      store_pickup_email: safe.store_pickup_email,
      store_pickup_phone: safe.store_pickup_phone,
      store_pickup_line1: safe.store_pickup_line1,
      store_pickup_city: safe.store_pickup_city,
      store_pickup_state: safe.store_pickup_state,
      store_pickup_country: safe.store_pickup_country,
      store_pickup_zip: safe.store_pickup_zip,
      updated_at: new Date().toISOString(),
    },
  ]);

  counts.products = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "products",
    listProducts().map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price_display: p.price_display,
      cost_cents: p.cost_cents ?? 0,
      description: p.description,
      selling_points: p.selling_points,
      image_path: p.image_path,
      status: p.status,
      sizes_json: JSON.stringify(p.sizes ?? ["2-3Y", "3-4Y", "5-6Y", "7-8Y"]),
      in_stock: p.in_stock === false ? 0 : 1,
      gender: p.gender ?? "UNISEX",
      age_group: p.age_group ?? "KIDS",
      season_tags_json: JSON.stringify(p.season_tags ?? ["EVERYDAY"]),
      is_new_arrival: p.is_new_arrival === false ? 0 : 1,
      is_featured: p.is_featured ? 1 : 0,
      weight_kg: p.weight_kg ?? 0.5,
      care_notes: p.care_notes ?? "",
    }))
  );

  counts.kid_models = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "kid_models",
    listKidModels().map((m) => ({
      id: m.id,
      name: m.name,
      age_range: m.age_range,
      gender: m.gender,
      notes: m.notes,
      image_path: m.image_path,
      active: m.active ? 1 : 0,
    }))
  );

  counts.brand_knowledge = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "brand_knowledge",
    listBrandKnowledge().map((k) => ({
      id: k.id,
      category: k.category,
      title: k.title,
      content: k.content,
    }))
  );

  counts.store_orders = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "store_orders",
    listStoreOrders(200).map((o) => ({
      id: o.id,
      order_ref: o.order_ref,
      customer_name: o.customer_name,
      customer_email: o.customer_email,
      customer_phone: o.customer_phone,
      customer_handle: o.customer_handle,
      delivery_address: o.delivery_address,
      delivery_city: o.delivery_city,
      delivery_state: o.delivery_state,
      delivery_country: o.delivery_country,
      order_source: o.order_source,
      payment_method: o.payment_method,
      items_json: JSON.stringify(o.items),
      shipping_fee_cents: o.shipping_fee_cents,
      carrier_name: o.carrier_name,
      tship_rate_id: o.tship_rate_id,
      tship_parcel_id: o.tship_parcel_id,
      tship_delivery_address_id: o.tship_delivery_address_id,
      tship_shipment_id: o.tship_shipment_id,
      tracking_number: o.tracking_number,
      shipping_status: o.shipping_status,
      total_cents: o.total_cents,
      status: o.status,
      paystack_reference: o.paystack_reference ?? null,
      paid_at: o.paid_at ?? null,
      utm_source: o.utm_source || "",
      utm_medium: o.utm_medium || "",
      utm_campaign: o.utm_campaign || "",
      utm_content: o.utm_content || "",
      fbclid: o.fbclid || "",
      fbp: o.fbp || "",
      fbc: o.fbc || "",
      event_id: o.event_id || "",
      survey_source: o.survey_source || "",
      survey_note: o.survey_note || "",
      payment_fee_cents: o.payment_fee_cents ?? 0,
      cogs_cents: o.cogs_cents ?? 0,
      notes: o.notes,
    }))
  );

  counts.sales_orders = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "sales_orders",
    listSalesOrders(200).map((so) => ({
      id: so.id,
      channel: so.channel,
      customer_handle: so.customer_handle,
      amount_cents: so.amount_cents,
      quantity: so.quantity,
      notes: so.notes,
    }))
  );

  counts.organic_posts = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "organic_posts",
    listOrganicPosts(100).map((op) => ({
      id: op.id,
      format: op.format,
      title: op.title,
      hook: op.hook,
      caption: op.caption,
      hashtags: op.hashtags,
      image_path: op.image_path,
      video_path: op.video_path,
      media_engine: op.media_engine,
      publish_to_facebook: op.publish_to_facebook === false ? 0 : 1,
      fb_post_id: op.fb_post_id ?? null,
      status: op.status,
      reach: op.reach,
      likes: op.likes,
      comments: op.comments,
      saves: op.saves,
      shares: op.shares,
    }))
  );

  counts.approval_queue = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "approval_queue",
    listApprovalQueue().map((aq) => ({
      id: aq.id,
      item_type: aq.item_type,
      status: aq.status,
      title: aq.title,
      summary: aq.summary,
      reason: aq.reason,
      season_tag: aq.season_tag,
      proposed_budget_cents: aq.proposed_budget_cents,
      channels_json: JSON.stringify(aq.channels),
      feedback_note: aq.feedback_note,
    }))
  );

  counts.project_memory = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "project_memory",
    listProjectMemory(150).map((pm) => ({
      id: pm.id,
      category: pm.category,
      title: pm.title,
      detail: pm.detail,
      metadata_json: pm.metadata_json,
    }))
  );

  counts.store_events = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "store_events",
    listStoreEvents(300).map((ev) => ({
      id: ev.id,
      session_id: ev.session_id,
      event_name: ev.event_name,
      event_id: ev.event_id,
      product_id: ev.product_id,
      value_cents: ev.value_cents,
      currency: ev.currency,
      utm_source: ev.utm_source,
      utm_medium: ev.utm_medium,
      utm_campaign: ev.utm_campaign,
      utm_content: ev.utm_content,
      fbclid: ev.fbclid,
      fbp: ev.fbp,
      fbc: ev.fbc,
      page_url: ev.page_url,
      capi_sent: ev.capi_sent,
    }))
  );

  counts.abandoned_carts = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "abandoned_carts",
    listAbandonedCarts(150).map((ac) => ({
      id: ac.id,
      session_id: ac.session_id,
      customer_name: ac.customer_name,
      customer_email: ac.customer_email,
      customer_phone: ac.customer_phone,
      items_json: JSON.stringify(ac.items),
      subtotal_cents: ac.subtotal_cents,
      utm_source: ac.utm_source,
      utm_campaign: ac.utm_campaign,
      status: ac.status,
      recovery_sent_at: ac.recovery_sent_at,
      recovered_order_ref: ac.recovered_order_ref,
    }))
  );

  counts.product_reviews = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "product_reviews",
    listProductReviews(undefined, 150).map((r) => ({
      id: r.id,
      product_id: r.product_id,
      order_ref: r.order_ref,
      customer_name: r.customer_name,
      rating: r.rating,
      title: r.title,
      body: r.body,
      verified_purchase: r.verified_purchase,
      approved: r.approved,
    }))
  );

  counts.voc_insights = await upsertTable(
    cfg.url,
    cfg.serviceRoleKey,
    "voc_insights",
    listVocInsights(50).map((v) => ({
      id: v.id,
      source_type: v.source_type,
      theme: v.theme,
      customer_quote: v.customer_quote,
      frequency_count: v.frequency_count,
      recommended_hook: v.recommended_hook,
    }))
  );

  const totalRows = Object.values(counts).reduce((a, b) => a + b, 0);
  logProjectMemory({
    category: "BRAND_FACT",
    title: "Supabase Cloud Sync Completed",
    detail: `Synced ${totalRows} rows across ${Object.keys(counts).length} Julz Kiddies tables to ${cfg.url}.`,
    metadata: counts,
  });

  return {
    ok: true,
    url: cfg.url,
    counts,
    message: `Synced ${totalRows} record(s) to Supabase (${cfg.url}).`,
  };
}
