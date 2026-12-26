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

/**
 * Syncs live products from Supabase Postgres into local SQLite so every Vercel
 * serverless container always sees the exact same permanent product catalog.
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

    // Remove stale local products that no longer exist in Supabase
    const localRows = db.prepare("SELECT id FROM products").all() as Array<{ id: number }>;
    for (const lr of localRows) {
      if (!remoteIds.has(Number(lr.id))) {
        db.prepare("DELETE FROM products WHERE id = ?").run(lr.id);
      }
    }

    lastHydratedAt = now;
  } catch {
    // fallback gracefully to local SQLite when offline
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
