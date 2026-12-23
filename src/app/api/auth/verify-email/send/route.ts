import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendVerificationOtp } from "@/lib/email-verification";

export const dynamic = "force-dynamic";

const Schema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  purpose: z.enum(["customer_register", "admin_register"]).default("customer_register"),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email address" },
        { status: 400 }
      );
    }

    const result = await sendVerificationOtp(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not send verification code";
    const status = message.includes("already exists") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
