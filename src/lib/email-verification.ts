import crypto from "node:crypto";
import { getDb, getUserWithPasswordByEmail } from "./db";

export type VerificationPurpose = "customer_register" | "admin_register";

function getOtpSecret(): string {
  return process.env.AUTH_SESSION_SECRET?.trim() || "julz-kiddies-otp-hmac-secret-v12";
}

function hashOtpCode(email: string, purpose: VerificationPurpose, code: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${email.trim().toLowerCase()}:${purpose}:${code.trim()}`)
    .digest("hex");
}

async function sendViaResend(params: {
  to: string;
  code: string;
  purpose: VerificationPurpose;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY not configured" };

  const from =
    process.env.EMAIL_FROM?.trim() || "Julz Kiddies <onboarding@resend.dev>";
  const subject =
    params.purpose === "admin_register"
      ? `Julz Kiddies Admin Verification Code: ${params.code}`
      : `Verify your Julz Kiddies email: ${params.code}`;

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#fdfbf6;border:1px solid #e7e5e4;color:#1c1917;">
      <p style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#78716c;margin:0 0 8px;">Julz Kiddies Store</p>
      <h1 style="font-size:20px;margin:0 0 12px;">Verify your email address</h1>
      <p style="font-size:14px;line-height:1.6;color:#44403c;margin:0 0 20px;">
        Enter this 6-digit verification code to complete creating your Julz Kiddies account. This code expires in 10 minutes.
      </p>
      <div style="background:#1c1917;color:#fdfbf6;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:8px;text-align:center;padding:16px;margin:0 0 20px;">
        ${params.code}
      </div>
      <p style="font-size:12px;color:#78716c;margin:0;">
        If you didn't request this code, you can safely ignore this email.
      </p>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      return { ok: false, error: `Resend HTTP ${res.status}: ${txt.slice(0, 140)}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Email delivery error",
    };
  }
}

export async function sendVerificationOtp(params: {
  email: string;
  purpose: VerificationPurpose;
}): Promise<{
  ok: boolean;
  delivery: "RESEND" | "DEV_PREVIEW";
  message: string;
  dev_code?: string;
}> {
  const email = params.email.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }

  if (getUserWithPasswordByEmail(email)) {
    throw new Error("An account with this email already exists. Please sign in instead.");
  }

  const db = getDb();

  // Rate limit: 1 code per 20 seconds per email+purpose
  const recent = db
    .prepare(
      `SELECT created_at FROM email_verifications
       WHERE email = ? AND purpose = ?
       ORDER BY id DESC LIMIT 1`
    )
    .get(email, params.purpose) as { created_at: string } | undefined;

  if (recent) {
    const ageMs = Date.now() - new Date(recent.created_at + "Z").getTime();
    if (ageMs >= 0 && ageMs < 20_000) {
      throw new Error("Please wait a few seconds before requesting another verification code.");
    }
  }

  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = hashOtpCode(email, params.purpose, code);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.prepare(
    `INSERT INTO email_verifications (email, purpose, code_hash, attempts, verified, expires_at)
     VALUES (?, ?, ?, 0, 0, ?)`
  ).run(email, params.purpose, codeHash, expiresAt);

  const resendResult = await sendViaResend({
    to: email,
    code,
    purpose: params.purpose,
  });

  if (resendResult.ok) {
    return {
      ok: true,
      delivery: "RESEND",
      message: `Verification code sent to ${email}. Check your inbox (and spam folder).`,
    };
  }

  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_DEV_OTP_PREVIEW) {
    throw new Error(
      "Email delivery service (RESEND_API_KEY) is not configured yet. Please contact the store admin."
    );
  }

  // Local dev convenience so founder can test verification end-to-end before adding RESEND_API_KEY
  console.log(
    `[Julz Kiddies Email Verification] ${params.purpose} code for ${email}: ${code}`
  );
  return {
    ok: true,
    delivery: "DEV_PREVIEW",
    message: `Verification code generated for ${email} (add RESEND_API_KEY in .env.local to send real emails).`,
    dev_code: code,
  };
}

export function verifyEmailOtp(params: {
  email: string;
  purpose: VerificationPurpose;
  code: string;
}): { verified: boolean; verification_token: string } {
  const email = params.email.trim().toLowerCase();
  const code = params.code.trim().replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Enter the 6-digit verification code.");
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, code_hash, attempts, verified, expires_at
       FROM email_verifications
       WHERE email = ? AND purpose = ? AND verified = 0
       ORDER BY id DESC LIMIT 1`
    )
    .get(email, params.purpose) as
    | {
        id: number;
        code_hash: string;
        attempts: number;
        verified: number;
        expires_at: string;
      }
    | undefined;

  if (!row) {
    throw new Error("No active verification code found. Please request a new code.");
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new Error("Verification code has expired. Please request a new code.");
  }

  if (row.attempts >= 5) {
    throw new Error("Too many invalid attempts. Please request a new verification code.");
  }

  const expectedHash = hashOtpCode(email, params.purpose, code);
  const a = Buffer.from(row.code_hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  const matches = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!matches) {
    db.prepare("UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?").run(
      row.id
    );
    throw new Error("Incorrect verification code. Please check and try again.");
  }

  const verificationToken = `evtok_${crypto.randomBytes(24).toString("hex")}`;
  db.prepare(
    `UPDATE email_verifications
     SET verified = 1, verification_token = ?, expires_at = ?
     WHERE id = ?`
  ).run(verificationToken, new Date(Date.now() + 15 * 60 * 1000).toISOString(), row.id);

  return { verified: true, verification_token: verificationToken };
}

export function consumeVerifiedEmailToken(params: {
  email: string;
  purpose: VerificationPurpose;
  verificationToken?: string | null;
}): boolean {
  const email = params.email.trim().toLowerCase();
  const token = (params.verificationToken || "").trim();
  if (!token) return false;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, expires_at FROM email_verifications
       WHERE email = ? AND purpose = ? AND verified = 1 AND verification_token = ?
       ORDER BY id DESC LIMIT 1`
    )
    .get(email, params.purpose, token) as { id: number; expires_at: string } | undefined;

  if (!row) return false;
  if (new Date(row.expires_at).getTime() < Date.now()) return false;

  // One-time use: delete all verification rows for this email+purpose once consumed
  db.prepare("DELETE FROM email_verifications WHERE email = ? AND purpose = ?").run(
    email,
    params.purpose
  );
  return true;
}
