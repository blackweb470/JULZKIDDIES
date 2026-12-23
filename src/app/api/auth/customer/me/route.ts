import { NextRequest, NextResponse } from "next/server";
import { getCustomerSessionFromRequest } from "@/lib/auth";
import { listOrdersForCustomer } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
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
