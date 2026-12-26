import { NextRequest, NextResponse } from "next/server";
import { getPublicStorePayload } from "@/lib/db";
import { hydrateBrandSettingsFromSupabase, hydrateProductsFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await Promise.all([
      hydrateProductsFromSupabase(),
      hydrateBrandSettingsFromSupabase(),
    ]);
    const sp = req.nextUrl.searchParams;
    const sortRaw = sp.get("sort");
    const payload = getPublicStorePayload({
      category: sp.get("category") || undefined,
      age_group: sp.get("age_group") || undefined,
      gender: sp.get("gender") || undefined,
      season: sp.get("season") || undefined,
      size: sp.get("size") || undefined,
      search: sp.get("search") || undefined,
      new_only: sp.get("new") === "1" || sp.get("new_only") === "true",
      in_stock_only: sp.get("in_stock") === "1" || sp.get("in_stock_only") === "true",
      sort:
        sortRaw === "price_asc" || sortRaw === "price_desc" ? sortRaw : "newest",
    });
    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load store" },
      { status: 500 }
    );
  }
}
