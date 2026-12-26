import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CUSTOMER_COOKIE_NAME,
  hashPassword,
  setSessionCookie,
  trySupabaseAuthSignup,
} from "@/lib/auth";
import { createUser, getUserWithPasswordByEmail } from "@/lib/db";
import { consumeVerifiedEmailToken } from "@/lib/email-verification";
import {
  hydrateUsersFromSupabase,
  upsertUserInSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

const Schema = z.object({
  email: z.string().trim().email("Valid email required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().max(40).optional().default(""),
  verification_token: z
    .string()
    .trim()
    .min(10, "Please verify your email address before creating an account."),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { email, password, full_name, phone, verification_token } = parsed.data;
    await hydrateUsersFromSupabase(true);
    if (getUserWithPasswordByEmail(email)) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const emailVerified = consumeVerifiedEmailToken({
      email,
      purpose: "customer_register",
      verificationToken: verification_token,
    });
    if (!emailVerified) {
      return NextResponse.json(
        {
          error:
            "Email verification required or expired. Please verify your email with the 6-digit code first.",
        },
        { status: 403 }
      );
    }

    const supabaseUserId = await trySupabaseAuthSignup({
      email,
      password,
      fullName: full_name,
      phone,
    });

    const passwordHash = hashPassword(password);
    await upsertUserInSupabase({
      email,
      password_hash: passwordHash,
      full_name,
      phone,
      role: "customer",
      supabase_user_id: supabaseUserId,
    });

    const user = createUser({
      email,
      password_hash: passwordHash,
      full_name,
      phone,
      role: "customer",
      supabase_user_id: supabaseUserId,
    });

    const res = NextResponse.json({ user, authenticated: true }, { status: 201 });
    setSessionCookie(res, CUSTOMER_COOKIE_NAME, user);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create account" },
      { status: 500 }
    );
  }
}
