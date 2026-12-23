import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, clearSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  clearSessionCookie(res, ADMIN_COOKIE_NAME);
  return res;
}
