import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyEmailOtp } from "@/lib/email-verification";

export const dynamic = "force-dynamic";

const Schema = z.object({
  email: z.string().trim().email("Valid email required"),
  purpose: z.enum(["customer_register", "admin_register"]).default("customer_register"),
  code: z.string().trim().min(6, "6-digit code required").max(8),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid verification code" },
        { status: 400 }
      );
    }

    const result = verifyEmailOtp(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification failed" },
      { status: 400 }
    );
  }
}
