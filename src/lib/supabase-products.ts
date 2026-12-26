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

    for (const o of rows) {
      upsert.run(
        Number(o.id),
        String(o.order_ref || `JULZ-${o.id}`),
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
    lastOrdersHydratedAt = now;
  } catch {
    // ignore transient failures
  }
}

export async function hydrateCoreFromSupabase(force = false): Promise<void> {
  await Promise.all([
    hydrateProductsFromSupabase(force),
    hydrateBrandSettingsFromSupabase(force),
    hydrateUsersFromSupabase(force),
    hydrateReferencesFromSupabase(force),
    hydrateOrdersFromSupabase(force),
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
