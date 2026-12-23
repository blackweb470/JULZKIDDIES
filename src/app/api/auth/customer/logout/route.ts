import { NextResponse } from "next/server";
import { clearSessionCookie, CUSTOMER_COOKIE_NAME } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  clearSessionCookie(res, CUSTOMER_COOKIE_NAME);
  return res;
}
