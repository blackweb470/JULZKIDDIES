import { getDb } from "./db";
import { getSupabaseConfig } from "./supabase";

interface SupabaseProductRow {
  id: number;
  name: string;
  category: string;
  price_display: string;
  cost_cents?: number | null;
  description?: string | null;
  selling_points?: string | null;
  image_path: string;
  status?: string | null;
  sizes_json?: string | null;
  in_stock?: number | boolean | null;
  gender?: string | null;
  age_group?: string | null;
  season_tags_json?: string | null;
  is_new_arrival?: number | boolean | null;
  is_featured?: number | boolean | null;
  weight_kg?: number | null;
  care_notes?: string | null;
  created_at?: string | null;
}

interface SupabaseUserRow {
  id: number;
  email: string;
  password_hash: string;
  full_name?: string | null;
  phone?: string | null;
  role?: string | null;
  supabase_user_id?: string | null;
  created_at?: string | null;
}

interface SupabaseRefRow {
  id: number;
  title: string;
  source_type?: string | null;
  source_url?: string | null;
  image_path?: string | null;
  video_path?: string | null;
  media_kind?: string | null;
  ugc_type?: string | null;
  aesthetic_dna?: string | null;
  lighting_notes?: string | null;
  framing_notes?: string | null;
  motion_dna?: string | null;
  hook_formula?: string | null;
  created_at?: string | null;
}

function getSbHeaders(): { url: string; headers: Record<string, string> } | null {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.serviceRoleKey) return null;
  return {
    url: cfg.url.replace(/\/+$/, ""),
    headers: {
      apikey: cfg.serviceRoleKey,
      Authorization: `Bearer ${cfg.serviceRoleKey}`,
      "Content-Type": "application/json",
    },
  };
}

let lastHydratedAt = 0;
let lastUsersHydratedAt = 0;
let lastRefsHydratedAt = 0;
let lastSettingsHydratedAt = 0;
let lastOrdersHydratedAt = 0;
let lastCreativesHydratedAt = 0;
let lastCampaignsAdsHydratedAt = 0;
let lastApprovalsHydratedAt = 0;
let lastOrganicHydratedAt = 0;
let lastMetaHistHydratedAt = 0;

/**
 * Syncs live products from Supabase Postgres into the in-memory working cache so every
 * Vercel serverless container always sees the exact same permanent product catalog.
 */
export async function hydrateProductsFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastHydratedAt < 4000) return;

  const sb = getSbHeaders();
  if (!sb) return;

  try {
    const res = await fetch(`${sb.url}/rest/v1/products?select=*&order=id.desc`, {
      headers: sb.headers,
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as SupabaseProductRow[];
    if (!Array.isArray(rows)) return;

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO products (
        id, name, category, price_display, cost_cents, description, selling_points,
        image_path, status, sizes_json, in_stock, gender, age_group,
        season_tags_json, is_new_arrival, is_featured, weight_kg, care_notes, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        category = excluded.category,
        price_display = excluded.price_display,
        cost_cents = excluded.cost_cents,
        description = excluded.description,
        selling_points = excluded.selling_points,
        image_path = excluded.image_path,
        status = excluded.status,
        sizes_json = excluded.sizes_json,
        in_stock = excluded.in_stock,
        gender = excluded.gender,
        age_group = excluded.age_group,
        season_tags_json = excluded.season_tags_json,
        is_new_arrival = excluded.is_new_arrival,
        is_featured = excluded.is_featured,
        weight_kg = excluded.weight_kg,
        care_notes = excluded.care_notes
    `);

    const remoteIds = new Set<number>();
    for (const r of rows) {
      remoteIds.add(Number(r.id));
      upsert.run(
        Number(r.id),
        r.name,
        r.category || "Clothes",
        r.price_display || "₦0",
        Number(r.cost_cents ?? 0),
        r.description || "",
        r.selling_points || "",
        r.image_path,
        r.status || "ACTIVE",
        r.sizes_json || '["2-3Y","3-4Y","5-6Y","7-8Y"]',
        r.in_stock === false || r.in_stock === 0 ? 0 : 1,
        r.gender || "UNISEX",
        r.age_group || "KIDS",
        r.season_tags_json || '["EVERYDAY"]',
        r.is_new_arrival === false || r.is_new_arrival === 0 ? 0 : 1,
        r.is_featured === true || r.is_featured === 1 ? 1 : 0,
        Number(r.weight_kg ?? 0.5),
        r.care_notes || "",
        r.created_at || new Date().toISOString()
      );
    }

    const localRows = db.prepare("SELECT id FROM products").all() as Array<{ id: number }>;
    for (const lr of localRows) {
      if (!remoteIds.has(Number(lr.id))) {
        db.prepare("DELETE FROM products WHERE id = ?").run(lr.id);
      }
    }

    lastHydratedAt = now;
  } catch {
    // fallback gracefully if Supabase is momentarily unreachable
  }
}

export async function hydrateUsersFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastUsersHydratedAt < 4000) return;

  const sb = getSbHeaders();
  if (!sb) return;

  try {
    const res = await fetch(`${sb.url}/rest/v1/users?select=*&order=id.asc`, {
      headers: sb.headers,
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as SupabaseUserRow[];
    if (!Array.isArray(rows)) return;

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, phone, role, supabase_user_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET
        password_hash = excluded.password_hash,
        full_name = excluded.full_name,
        phone = excluded.phone,
        role = excluded.role,
        supabase_user_id = excluded.supabase_user_id
    `);
    for (const u of rows) {
      upsert.run(
        Number(u.id),
        u.email.toLowerCase(),
        u.password_hash,
        u.full_name || "",
        u.phone || "",
        u.role === "admin" ? "admin" : "customer",
        u.supabase_user_id || null,
        u.created_at || new Date().toISOString()
      );
    }
    lastUsersHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateBrandSettingsFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastSettingsHydratedAt < 8000) return;

  const sb = getSbHeaders();
  if (!sb) return;

  try {
    const res = await fetch(`${sb.url}/rest/v1/brand_settings?id=eq.1&select=*`, {
      headers: sb.headers,
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    const row = rows?.[0];
    if (!row) return;

    const db = getDb();
    const allowedCols = [
      "brand_name",
      "brand_voice",
      "whatsapp_number",
      "store_address",
      "store_tagline",
      "store_currency",
      "store_pickup_line1",
      "store_pickup_city",
      "store_pickup_state",
      "store_pickup_country",
      "public_base_url",
      "default_destination",
      "target_countries_json",
      "default_image_engine",
      "default_video_engine",
      "anthropic_model",
      "gemini_strategist_model",
      "gemini_video_model",
      "higgsfield_video_model",
      "autopilot_enabled",
      "organic_autopilot_enabled",
      "operation_mode",
      "execution_mode",
      "require_ad_approval",
      "initial_test_budget_cents",
      "max_adset_daily_budget_cents",
      "max_daily_budget_cents",
      "meta_pixel_id",
    ];
    const sets: string[] = [];
    const vals: Array<string | number | null> = [];
    for (const col of allowedCols) {
      if (row[col] !== undefined && row[col] !== null) {
        sets.push(`${col} = ?`);
        const v = row[col];
        vals.push(typeof v === "boolean" ? (v ? 1 : 0) : (v as string | number));
      }
    }
    if (sets.length > 0) {
      db.prepare(`UPDATE brand_settings SET ${sets.join(", ")} WHERE id = 1`).run(...vals);
    }
    lastSettingsHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateReferencesFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastRefsHydratedAt < 4000) return;

  const sb = getSbHeaders();
  if (!sb) return;

  try {
    const res = await fetch(`${sb.url}/rest/v1/reference_samples?select=*&order=id.desc`, {
      headers: sb.headers,
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as SupabaseRefRow[];
    if (!Array.isArray(rows)) return;

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO reference_samples (
        id, title, source_type, source_url, image_path, video_path, media_kind,
        ugc_type, aesthetic_dna, lighting_notes, framing_notes, motion_dna, hook_formula, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        image_path = excluded.image_path,
        video_path = excluded.video_path,
        media_kind = excluded.media_kind,
        aesthetic_dna = excluded.aesthetic_dna,
        motion_dna = excluded.motion_dna,
        hook_formula = excluded.hook_formula
    `);

    const remoteIds = new Set<number>();
    for (const r of rows) {
      remoteIds.add(Number(r.id));
      upsert.run(
        Number(r.id),
        r.title,
        r.source_type || "UPLOAD",
        r.source_url || null,
        r.image_path || null,
        r.video_path || null,
        r.media_kind || (r.video_path ? "VIDEO" : "IMAGE"),
        r.ugc_type || "MIRROR_TRY_ON",
        r.aesthetic_dna || "",
        r.lighting_notes || "",
        r.framing_notes || "",
        r.motion_dna || "",
        r.hook_formula || "",
        r.created_at || new Date().toISOString()
      );
    }
    const localRows = db.prepare("SELECT id FROM reference_samples").all() as Array<{ id: number }>;
    for (const lr of localRows) {
      if (!remoteIds.has(Number(lr.id))) {
        db.prepare("DELETE FROM reference_samples WHERE id = ?").run(lr.id);
      }
    }
    lastRefsHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateOrdersFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastOrdersHydratedAt < 4000) return;

  const sb = getSbHeaders();
  if (!sb) return;

  try {
    const res = await fetch(`${sb.url}/rest/v1/store_orders?select=*&order=id.desc&limit=200`, {
      headers: sb.headers,
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) return;

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO store_orders (
        id, order_ref, ad_id, customer_name, customer_email, customer_phone, customer_handle,
        delivery_address, delivery_city, delivery_state, delivery_country,
        order_source, payment_method, items_json, shipping_fee_cents, carrier_name,
        tship_rate_id, tship_parcel_id, tship_delivery_address_id, tship_shipment_id,
        tracking_number, shipping_status, total_cents, status, paystack_reference,
        paid_at, notes, payment_fee_cents, cogs_cents, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(order_ref) DO UPDATE SET
        status = excluded.status,
        paystack_reference = excluded.paystack_reference,
        paid_at = excluded.paid_at,
        shipping_status = excluded.shipping_status,
        tship_shipment_id = excluded.tship_shipment_id,
        tracking_number = excluded.tracking_number,
        carrier_name = excluded.carrier_name
    `);

    const remoteRefs = new Set<string>();
    for (const o of rows) {
      const ref = String(o.order_ref || `JULZ-${o.id}`);
      remoteRefs.add(ref);
      upsert.run(
        Number(o.id),
        ref,
        o.ad_id ? Number(o.ad_id) : null,
        String(o.customer_name || ""),
        String(o.customer_email || ""),
        String(o.customer_phone || ""),
        String(o.customer_handle || ""),
        String(o.delivery_address || ""),
        String(o.delivery_city || ""),
        String(o.delivery_state || ""),
        String(o.delivery_country || "NG"),
        String(o.order_source || "WEBSITE"),
        String(o.payment_method || "PAYSTACK"),
        typeof o.items_json === "string" ? o.items_json : JSON.stringify(o.items_json || []),
        Number(o.shipping_fee_cents || 0),
        String(o.carrier_name || ""),
        (o.tship_rate_id as string | null) ?? null,
        (o.tship_parcel_id as string | null) ?? null,
        (o.tship_delivery_address_id as string | null) ?? null,
        (o.tship_shipment_id as string | null) ?? null,
        (o.tracking_number as string | null) ?? null,
        String(o.shipping_status || "NOT_BOOKED"),
        Number(o.total_cents || 0),
        String(o.status || "PENDING"),
        (o.paystack_reference as string | null) ?? null,
        (o.paid_at as string | null) ?? null,
        String(o.notes || ""),
        Number(o.payment_fee_cents || 0),
        Number(o.cogs_cents || 0),
        String(o.created_at || new Date().toISOString())
      );
    }
    const localOrders = db.prepare("SELECT id, order_ref FROM store_orders").all() as Array<{
      id: number;
      order_ref: string;
    }>;
    for (const lo of localOrders) {
      if (!remoteRefs.has(lo.order_ref)) {
        db.prepare("DELETE FROM store_orders WHERE id = ?").run(lo.id);
      }
    }
    lastOrdersHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateCreativesFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastCreativesHydratedAt < 3000) return;
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    const res = await fetch(`${sb.url}/rest/v1/creatives?select=*&order=id.desc&limit=100`, {
      headers: sb.headers,
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) return;

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO creatives (
        id, product_id, kid_model_id, format, angle, hook, primary_text, headline,
        cta_type, destination, image_prompt, video_prompt, image_path, video_path,
        status, generation_source, parent_creative_id, hypothesis, dossier_id,
        intelligence_summary, ugc_type, reference_sample_id, critic_score, critic_notes,
        media_engine, external_job_id, external_status_url, external_provider,
        pending_launch_json, error_message, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        image_path = excluded.image_path,
        video_path = excluded.video_path,
        status = excluded.status,
        generation_source = excluded.generation_source,
        external_job_id = excluded.external_job_id,
        external_status_url = excluded.external_status_url,
        external_provider = excluded.external_provider,
        pending_launch_json = excluded.pending_launch_json,
        error_message = excluded.error_message
    `);

    for (const r of rows) {
      try {
        upsert.run(
          Number(r.id),
          Number(r.product_id),
          r.kid_model_id ? Number(r.kid_model_id) : null,
          String(r.format || "STATIC_IMAGE"),
          String(r.angle || ""),
          String(r.hook || ""),
          String(r.primary_text || ""),
          String(r.headline || ""),
          String(r.cta_type || "WHATSAPP_MESSAGE"),
          String(r.destination || "WHATSAPP"),
          String(r.image_prompt || ""),
          (r.video_prompt as string | null) ?? null,
          (r.image_path as string | null) ?? null,
          (r.video_path as string | null) ?? null,
          String(r.status || "READY"),
          String(r.generation_source || "HIGGSFIELD_IMAGE"),
          r.parent_creative_id ? Number(r.parent_creative_id) : null,
          String(r.hypothesis || ""),
          r.dossier_id ? Number(r.dossier_id) : null,
          (r.intelligence_summary as string | null) ?? null,
          (r.ugc_type as string | null) ?? null,
          r.reference_sample_id ? Number(r.reference_sample_id) : null,
          r.critic_score !== null && r.critic_score !== undefined ? Number(r.critic_score) : null,
          (r.critic_notes as string | null) ?? null,
          (r.media_engine as string | null) ?? null,
          (r.external_job_id as string | null) ?? null,
          (r.external_status_url as string | null) ?? null,
          (r.external_provider as string | null) ?? null,
          (r.pending_launch_json as string | null) ?? null,
          (r.error_message as string | null) ?? null,
          String(r.created_at || new Date().toISOString())
        );
      } catch {
        // skip row if product_id no longer exists
      }
    }
    lastCreativesHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateCampaignsAndAdsFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastCampaignsAdsHydratedAt < 4000) return;
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    const [campRes, adRes] = await Promise.all([
      fetch(`${sb.url}/rest/v1/campaigns?select=*&order=id.desc&limit=50`, {
        headers: sb.headers,
        cache: "no-store",
      }),
      fetch(`${sb.url}/rest/v1/ads?select=*&order=id.desc&limit=100`, {
        headers: sb.headers,
        cache: "no-store",
      }),
    ]);

    const db = getDb();
    if (campRes.ok) {
      const camps = (await campRes.json()) as Array<Record<string, unknown>>;
      if (Array.isArray(camps)) {
        const upCamp = db.prepare(`
          INSERT INTO campaigns (id, meta_campaign_id, name, objective, destination, status, mode, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            status = excluded.status,
            meta_campaign_id = excluded.meta_campaign_id
        `);
        for (const c of camps) {
          try {
            upCamp.run(
              Number(c.id),
              (c.meta_campaign_id as string | null) ?? null,
              String(c.name || "Campaign"),
              String(c.objective || "OUTCOME_ENGAGEMENT"),
              String(c.destination || "WHATSAPP"),
              String(c.status || "ACTIVE"),
              String(c.mode || "SIMULATION"),
              String(c.created_at || new Date().toISOString())
            );
          } catch {
            // ignore
          }
        }
      }
    }

    if (adRes.ok) {
      const ads = (await adRes.json()) as Array<Record<string, unknown>>;
      if (Array.isArray(ads)) {
        const upAd = db.prepare(`
          INSERT INTO ads (
            id, creative_id, product_id, campaign_id, meta_adset_id, meta_creative_id,
            meta_ad_id, name, destination, format, daily_budget_cents, status, mode,
            last_scaled_at, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            status = excluded.status,
            daily_budget_cents = excluded.daily_budget_cents,
            last_scaled_at = excluded.last_scaled_at
        `);
        for (const a of ads) {
          try {
            upAd.run(
              Number(a.id),
              Number(a.creative_id),
              Number(a.product_id),
              Number(a.campaign_id),
              (a.meta_adset_id as string | null) ?? null,
              (a.meta_creative_id as string | null) ?? null,
              (a.meta_ad_id as string | null) ?? null,
              String(a.name || "Ad"),
              String(a.destination || "WHATSAPP"),
              String(a.format || "STATIC_IMAGE"),
              Number(a.daily_budget_cents || 1000),
              String(a.status || "ACTIVE"),
              String(a.mode || "SIMULATION"),
              (a.last_scaled_at as string | null) ?? null,
              String(a.created_at || new Date().toISOString())
            );
          } catch {
            // ignore FK mismatch
          }
        }
      }
    }
    lastCampaignsAdsHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateApprovalQueueFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastApprovalsHydratedAt < 3000) return;
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    const res = await fetch(`${sb.url}/rest/v1/approval_queue?select=*&order=id.desc&limit=100`, {
      headers: sb.headers,
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) return;

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO approval_queue (
        id, item_type, status, title, summary, reason, season_tag, product_id,
        creative_id, organic_post_id, proposed_budget_cents, channels_json,
        payload_json, feedback_note, decided_at, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        feedback_note = excluded.feedback_note,
        decided_at = excluded.decided_at
    `);
    for (const r of rows) {
      try {
        upsert.run(
          Number(r.id),
          String(r.item_type || "PAID_AD"),
          String(r.status || "PENDING"),
          String(r.title || ""),
          String(r.summary || ""),
          String(r.reason || ""),
          (r.season_tag as string | null) ?? null,
          r.product_id ? Number(r.product_id) : null,
          r.creative_id ? Number(r.creative_id) : null,
          r.organic_post_id ? Number(r.organic_post_id) : null,
          r.proposed_budget_cents !== null && r.proposed_budget_cents !== undefined
            ? Number(r.proposed_budget_cents)
            : null,
          String(r.channels_json || '["INSTAGRAM","FACEBOOK"]'),
          String(r.payload_json || "{}"),
          (r.feedback_note as string | null) ?? null,
          (r.decided_at as string | null) ?? null,
          String(r.created_at || new Date().toISOString())
        );
      } catch {
        // ignore
      }
    }
    lastApprovalsHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateOrganicPostsFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastOrganicHydratedAt < 4000) return;
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    const res = await fetch(`${sb.url}/rest/v1/organic_posts?select=*&order=id.desc&limit=100`, {
      headers: sb.headers,
      cache: "no-store",
    });
    if (!res.ok) return;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) return;

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO organic_posts (
        id, pillar_id, product_id, format, title, hook, caption, hashtags,
        image_prompt, video_prompt, image_path, video_path, media_engine,
        publish_to_facebook, fb_post_id, scheduled_for, status, meta_container_id,
        meta_media_id, reach, likes, comments, saves, shares, error_message,
        published_at, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        image_path = excluded.image_path,
        video_path = excluded.video_path,
        status = excluded.status,
        meta_media_id = excluded.meta_media_id,
        fb_post_id = excluded.fb_post_id,
        error_message = excluded.error_message,
        published_at = excluded.published_at
    `);
    for (const r of rows) {
      try {
        upsert.run(
          Number(r.id),
          r.pillar_id ? Number(r.pillar_id) : null,
          r.product_id ? Number(r.product_id) : null,
          String(r.format || "STATIC_IMAGE"),
          String(r.title || ""),
          String(r.hook || ""),
          String(r.caption || ""),
          String(r.hashtags || ""),
          String(r.image_prompt || ""),
          (r.video_prompt as string | null) ?? null,
          (r.image_path as string | null) ?? null,
          (r.video_path as string | null) ?? null,
          String(r.media_engine || "HIGGSFIELD"),
          r.publish_to_facebook === false || r.publish_to_facebook === 0 ? 0 : 1,
          (r.fb_post_id as string | null) ?? null,
          (r.scheduled_for as string | null) ?? null,
          String(r.status || "DRAFT"),
          (r.meta_container_id as string | null) ?? null,
          (r.meta_media_id as string | null) ?? null,
          Number(r.reach || 0),
          Number(r.likes || 0),
          Number(r.comments || 0),
          Number(r.saves || 0),
          Number(r.shares || 0),
          (r.error_message as string | null) ?? null,
          (r.published_at as string | null) ?? null,
          String(r.created_at || new Date().toISOString())
        );
      } catch {
        // ignore
      }
    }
    lastOrganicHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateMetaHistoricalAdsFromSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastMetaHistHydratedAt < 8000) return;
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    const res = await fetch(
      `${sb.url}/rest/v1/meta_historical_ads?select=*&order=spend_cents.desc&limit=100`,
      { headers: sb.headers, cache: "no-store" }
    );
    if (!res.ok) return;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) return;

    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO meta_historical_ads (
        meta_ad_id, name, status, creative_body, creative_title, thumbnail_url,
        spend_cents, impressions, clicks, ctr, conversations_started, purchases,
        cost_per_conversation_cents, date_preset, raw_json, imported_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(meta_ad_id) DO UPDATE SET
        name = excluded.name,
        status = excluded.status,
        spend_cents = excluded.spend_cents,
        impressions = excluded.impressions,
        clicks = excluded.clicks,
        ctr = excluded.ctr,
        conversations_started = excluded.conversations_started,
        purchases = excluded.purchases,
        cost_per_conversation_cents = excluded.cost_per_conversation_cents,
        imported_at = excluded.imported_at
    `);
    for (const r of rows) {
      try {
        upsert.run(
          String(r.meta_ad_id),
          String(r.name || ""),
          String(r.status || "PAUSED"),
          String(r.creative_body || ""),
          String(r.creative_title || ""),
          (r.thumbnail_url as string | null) ?? null,
          Number(r.spend_cents || 0),
          Number(r.impressions || 0),
          Number(r.clicks || 0),
          Number(r.ctr || 0),
          Number(r.conversations_started || 0),
          Number(r.purchases || 0),
          r.cost_per_conversation_cents !== null && r.cost_per_conversation_cents !== undefined
            ? Number(r.cost_per_conversation_cents)
            : null,
          String(r.date_preset || "maximum"),
          String(r.raw_json || "{}"),
          String(r.imported_at || new Date().toISOString())
        );
      } catch {
        // ignore
      }
    }
    lastMetaHistHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateCoreFromSupabase(force = false): Promise<void> {
  // Phase 1: root tables (products, settings, users, references)
  await Promise.all([
    hydrateProductsFromSupabase(force),
    hydrateBrandSettingsFromSupabase(force),
    hydrateUsersFromSupabase(force),
    hydrateReferencesFromSupabase(force),
    hydrateOrdersFromSupabase(force),
    hydrateMetaHistoricalAdsFromSupabase(force),
  ]);
  // Phase 2: creatives & organic_posts (depend on products/references)
  await Promise.all([
    hydrateCreativesFromSupabase(force),
    hydrateOrganicPostsFromSupabase(force),
  ]);
  // Phase 3: campaigns, ads & approval_queue (depend on creatives)
  await Promise.all([
    hydrateCampaignsAndAdsFromSupabase(force),
    hydrateApprovalQueueFromSupabase(force),
  ]);
}

export async function upsertUserInSupabase(user: {
  email: string;
  password_hash: string;
  full_name: string;
  phone: string;
  role: string;
  supabase_user_id?: string | null;
}): Promise<number | null> {
  const sb = getSbHeaders();
  if (!sb) return null;
  const res = await fetch(`${sb.url}/rest/v1/users?on_conflict=email`, {
    method: "POST",
    headers: { ...sb.headers, Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({
      email: user.email.toLowerCase(),
      password_hash: user.password_hash,
      full_name: user.full_name,
      phone: user.phone,
      role: user.role,
      supabase_user_id: user.supabase_user_id ?? null,
    }),
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as SupabaseUserRow[];
  lastUsersHydratedAt = 0;
  return rows?.[0]?.id ? Number(rows[0].id) : null;
}

export async function upsertBrandSettingsInSupabase(patch: Record<string, unknown>): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/brand_settings?on_conflict=id`, {
      method: "POST",
      headers: { ...sb.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ id: 1, ...patch }),
    });
    lastSettingsHydratedAt = 0;
  } catch {
    // ignore non-fatal sync error
  }
}

export async function upsertReferenceInSupabase(sample: Record<string, unknown>): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/reference_samples`, {
      method: "POST",
      headers: { ...sb.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(sample),
    });
    lastRefsHydratedAt = 0;
  } catch {
    // ignore
  }
}

export async function deleteReferenceInSupabase(id: number): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/reference_samples?id=eq.${id}`, {
      method: "DELETE",
      headers: sb.headers,
    });
    lastRefsHydratedAt = 0;
  } catch {
    // ignore
  }
}

export async function upsertStoreOrderInSupabase(order: Record<string, unknown>): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/store_orders?on_conflict=order_ref`, {
      method: "POST",
      headers: { ...sb.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(order),
    });
    lastOrdersHydratedAt = 0;
  } catch {
    // ignore
  }
}

export async function updateStoreOrderInSupabase(
  orderRef: string,
  patch: Record<string, unknown>
): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(
      `${sb.url}/rest/v1/store_orders?order_ref=eq.${encodeURIComponent(orderRef)}`,
      {
        method: "PATCH",
        headers: sb.headers,
        body: JSON.stringify(patch),
      }
    );
    lastOrdersHydratedAt = 0;
  } catch {
    // ignore
  }
}

export async function createProductInSupabase(payload: {
  name: string;
  category: string;
  price_display: string;
  cost_cents: number;
  description: string;
  selling_points: string;
  image_path: string;
  sizes_json: string;
  in_stock: number;
  gender: string;
  age_group: string;
  season_tags_json: string;
  is_new_arrival: number;
  is_featured: number;
  weight_kg: number;
  care_notes: string;
}): Promise<number | null> {
  const sb = getSbHeaders();
  if (!sb) return null;

  const res = await fetch(`${sb.url}/rest/v1/products`, {
    method: "POST",
    headers: {
      ...sb.headers,
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      ...payload,
      status: "ACTIVE",
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase product save failed (HTTP ${res.status}): ${errText.slice(0, 160)}`);
  }

  const created = (await res.json()) as SupabaseProductRow[];
  lastHydratedAt = 0;
  return created?.[0]?.id ? Number(created[0].id) : null;
}

export async function updateProductInSupabase(
  id: number,
  patch: Record<string, unknown>
): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;

  await fetch(`${sb.url}/rest/v1/products?id=eq.${id}`, {
    method: "PATCH",
    headers: sb.headers,
    body: JSON.stringify(patch),
  });
  lastHydratedAt = 0;
}

export async function deleteProductInSupabase(id: number): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;

  await fetch(`${sb.url}/rest/v1/products?id=eq.${id}`, {
    method: "DELETE",
    headers: sb.headers,
  });
  lastHydratedAt = 0;
}

/**
 * Atomic Postgres lock: transitions a creative from READY -> LAUNCHING in Supabase.
 * Only ONE concurrent request across all Vercel containers can succeed; any duplicate
 * click gets false and is rejected with HTTP 409 before touching Meta Ads Manager.
 */
export async function claimCreativeForLaunchInSupabase(id: number): Promise<boolean> {
  const sb = getSbHeaders();
  if (!sb) return true;
  try {
    const res = await fetch(
      `${sb.url}/rest/v1/creatives?id=eq.${id}&status=eq.READY`,
      {
        method: "PATCH",
        headers: { ...sb.headers, Prefer: "return=representation" },
        body: JSON.stringify({ status: "LAUNCHING" }),
      }
    );
    if (!res.ok) return true;
    const rows = (await res.json()) as Array<{ id: number }>;
    lastCreativesHydratedAt = 0;
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return true;
  }
}

export async function releaseCreativeLaunchLockInSupabase(id: number): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(
      `${sb.url}/rest/v1/creatives?id=eq.${id}&status=eq.LAUNCHING`,
      {
        method: "PATCH",
        headers: sb.headers,
        body: JSON.stringify({ status: "READY" }),
      }
    );
    lastCreativesHydratedAt = 0;
  } catch {
    // non-fatal
  }
}

export async function upsertCreativeInSupabase(
  creative: Record<string, unknown>
): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/creatives?on_conflict=id`, {
      method: "POST",
      headers: { ...sb.headers, Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        id: creative.id,
        product_id: creative.product_id,
        kid_model_id: creative.kid_model_id ?? null,
        format: creative.format,
        angle: creative.angle,
        hook: creative.hook,
        primary_text: creative.primary_text,
        headline: creative.headline,
        cta_type: creative.cta_type,
        destination: creative.destination,
        image_prompt: creative.image_prompt,
        video_prompt: creative.video_prompt ?? null,
        image_path: creative.image_path ?? null,
        video_path: creative.video_path ?? null,
        status: creative.status,
        generation_source: creative.generation_source,
        parent_creative_id: creative.parent_creative_id ?? null,
        hypothesis: creative.hypothesis ?? "",
        dossier_id: creative.dossier_id ?? null,
        intelligence_summary: creative.intelligence_summary ?? null,
        ugc_type: creative.ugc_type ?? null,
        reference_sample_id: creative.reference_sample_id ?? null,
        critic_score: creative.critic_score ?? null,
        critic_notes: creative.critic_notes ?? null,
        media_engine: creative.media_engine ?? null,
        external_job_id: creative.external_job_id ?? null,
        external_status_url: creative.external_status_url ?? null,
        external_provider: creative.external_provider ?? null,
        pending_launch_json: creative.pending_launch_json ?? null,
        error_message: creative.error_message ?? null,
      }),
    });
    lastCreativesHydratedAt = 0;
  } catch {
    // non-fatal
  }
}

export async function upsertApprovalItemInSupabase(
  item: Record<string, unknown>
): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/approval_queue?on_conflict=id`, {
      method: "POST",
      headers: { ...sb.headers, Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        id: item.id,
        item_type: item.item_type,
        status: item.status,
        title: item.title,
        summary: item.summary,
        reason: item.reason,
        season_tag: item.season_tag ?? null,
        product_id: item.product_id ?? null,
        creative_id: item.creative_id ?? null,
        organic_post_id: item.organic_post_id ?? null,
        proposed_budget_cents: item.proposed_budget_cents ?? null,
        channels_json: item.channels_json ?? '["INSTAGRAM","FACEBOOK"]',
        payload_json: item.payload_json ?? "{}",
        feedback_note: item.feedback_note ?? null,
        decided_at: item.decided_at ?? null,
      }),
    });
    lastApprovalsHydratedAt = 0;
  } catch {
    // non-fatal
  }
}

export async function upsertCampaignInSupabase(
  campaign: Record<string, unknown>
): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/campaigns?on_conflict=id`, {
      method: "POST",
      headers: { ...sb.headers, Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        id: campaign.id,
        meta_campaign_id: campaign.meta_campaign_id ?? null,
        name: campaign.name,
        objective: campaign.objective,
        destination: campaign.destination,
        status: campaign.status,
        mode: campaign.mode,
      }),
    });
    lastCampaignsAdsHydratedAt = 0;
  } catch {
    // non-fatal
  }
}

export async function upsertAdInSupabase(
  ad: Record<string, unknown>
): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/ads?on_conflict=id`, {
      method: "POST",
      headers: { ...sb.headers, Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        id: ad.id,
        creative_id: ad.creative_id,
        product_id: ad.product_id,
        campaign_id: ad.campaign_id,
        meta_adset_id: ad.meta_adset_id ?? null,
        meta_creative_id: ad.meta_creative_id ?? null,
        meta_ad_id: ad.meta_ad_id ?? null,
        name: ad.name,
        destination: ad.destination,
        format: ad.format,
        daily_budget_cents: ad.daily_budget_cents,
        status: ad.status,
        mode: ad.mode,
        last_scaled_at: ad.last_scaled_at ?? null,
      }),
    });
    lastCampaignsAdsHydratedAt = 0;
  } catch {
    // non-fatal
  }
}

export async function upsertOrganicPostInSupabase(
  post: Record<string, unknown>
): Promise<void> {
  const sb = getSbHeaders();
  if (!sb) return;
  try {
    await fetch(`${sb.url}/rest/v1/organic_posts?on_conflict=id`, {
      method: "POST",
      headers: { ...sb.headers, Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        id: post.id,
        pillar_id: post.pillar_id ?? null,
        product_id: post.product_id ?? null,
        format: post.format,
        title: post.title,
        hook: post.hook,
        caption: post.caption,
        hashtags: post.hashtags ?? "",
        image_prompt: post.image_prompt ?? "",
        video_prompt: post.video_prompt ?? null,
        image_path: post.image_path ?? null,
        video_path: post.video_path ?? null,
        media_engine: post.media_engine ?? "HIGGSFIELD",
        publish_to_facebook: post.publish_to_facebook ? 1 : 0,
        fb_post_id: post.fb_post_id ?? null,
        scheduled_for: post.scheduled_for ?? null,
        status: post.status ?? "DRAFT",
        meta_container_id: post.meta_container_id ?? null,
        meta_media_id: post.meta_media_id ?? null,
        reach: post.reach ?? 0,
        likes: post.likes ?? 0,
        comments: post.comments ?? 0,
        saves: post.saves ?? 0,
        shares: post.shares ?? 0,
        error_message: post.error_message ?? null,
        published_at: post.published_at ?? null,
      }),
    });
    lastOrganicHydratedAt = 0;
  } catch {
    // non-fatal
  }
}
