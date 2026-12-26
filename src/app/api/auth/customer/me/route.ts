import { NextRequest, NextResponse } from "next/server";
import { getCustomerSessionFromRequest } from "@/lib/auth";
import { listOrdersForCustomer } from "@/lib/db";
import {
  hydrateOrdersFromSupabase,
  hydrateUsersFromSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await Promise.all([hydrateUsersFromSupabase(), hydrateOrdersFromSupabase()]);
  const user = getCustomerSessionFromRequest(req);
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null, orders: [] });
  }
  const orders = listOrdersForCustomer(user.id, user.email);
  return NextResponse.json({
    authenticated: true,
    user,
    orders,
  });
}
