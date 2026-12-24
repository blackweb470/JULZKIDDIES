import crypto from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { getUserById } from "./db";
import { getSupabaseConfig } from "./supabase";
import type { AppUser } from "./types";

export const ADMIN_COOKIE_NAME = "julz_admin_session";
export const CUSTOMER_COOKIE_NAME = "julz_customer_session";

function getSessionSecret(): string {
  const env = process.env.AUTH_SESSION_SECRET?.trim();
  if (env) return env;
  // Shared stable fallback so Node runtime and Next.js Edge middleware verify identically
  return "julz-kiddies-session-hmac-secret-v10";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, hash] = storedHash.split(":");
  if (!salt || !hash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hash, "hex");
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

interface SessionPayload {
  uid: number;
  role: "admin" | "customer";
  exp: number;
}

function signPayload(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed?.uid || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookie(
  res: NextResponse,
  cookieName: string,
  user: AppUser
) {
  const token = signPayload({
    uid: user.id,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
  });
  res.cookies.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export function clearSessionCookie(res: NextResponse, cookieName: string) {
  res.cookies.set(cookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function getAdminSessionFromRequest(req: NextRequest): AppUser | null {
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const payload = verifyToken(token);
  if (!payload || payload.role !== "admin") return null;
  const user = getUserById(payload.uid);
  return user && user.role === "admin" ? user : null;
}

export function getCustomerSessionFromRequest(req: NextRequest): AppUser | null {
  const token = req.cookies.get(CUSTOMER_COOKIE_NAME)?.value;
  const payload = verifyToken(token);
  if (!payload) return null;
  return getUserById(payload.uid);
}

/**
 * Best-effort Supabase Auth admin user creation (already email-verified via our Resend 6-digit OTP).
 * Uses /auth/v1/admin/users with email_confirm: true so Supabase NEVER sends a duplicate confirmation email.
 */
export async function trySupabaseAuthSignup(params: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}): Promise<string | null> {
  try {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.serviceRoleKey) return null;
    const res = await fetch(`${cfg.url}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        apikey: cfg.serviceRoleKey,
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: params.email,
        password: params.password,
        email_confirm: true,
        user_metadata: { full_name: params.fullName, phone: params.phone || "" },
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { id?: string; user?: { id?: string } };
    return json.user?.id || json.id || null;
  } catch {
    return null;
  }
}
