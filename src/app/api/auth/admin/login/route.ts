import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN_COOKIE_NAME, setSessionCookie, verifyPassword } from "@/lib/auth";
import { getUserWithPasswordByEmail } from "@/lib/db";
import { hydrateUsersFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

const Schema = z.object({
  email: z.string().trim().email("Valid email required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    await hydrateUsersFromSupabase(true);
    const record = getUserWithPasswordByEmail(parsed.data.email);
    if (!record || record.role !== "admin" || !verifyPassword(parsed.data.password, record.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const { password_hash: _ignored, ...safeUser } = record;
    const res = NextResponse.json({ user: safeUser, authenticated: true });
    setSessionCookie(res, ADMIN_COOKIE_NAME, safeUser);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
