"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Loader2, Lock, MailCheck, ShieldCheck } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [otpInfo, setOtpInfo] = useState<string | null>(null);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetVerification = () => {
    setOtpSent(false);
    setOtpCode("");
    setVerificationToken(null);
    setOtpInfo(null);
    setDevPreviewCode(null);
  };

  const handleSendOtp = async () => {
    setError(null);
    setOtpInfo(null);
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address first.");
      return;
    }
    setOtpSending(true);
    try {
      const res = await fetch("/api/auth/verify-email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), purpose: "admin_register" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not send verification code.");
        return;
      }
      setOtpSent(true);
      setOtpInfo(json.message || "Verification code sent.");
      setDevPreviewCode(json.dev_code || null);
    } finally {
      setOtpSending(false);
    }
  };

  const handleConfirmOtp = async () => {
    setError(null);
    setOtpVerifying(true);
    try {
      const res = await fetch("/api/auth/verify-email/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          purpose: "admin_register",
          code: otpCode.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid verification code.");
        return;
      }
      setVerificationToken(json.verification_token);
      setOtpInfo("Email verified! You can now create your owner account.");
      setDevPreviewCode(null);
    } finally {
      setOtpVerifying(false);
    }
  };

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await fetch("/api/auth/admin/me", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (json.authenticated) {
          router.replace("/admin");
          return;
        }
        setNeedsSetup(Boolean(json.needs_setup));
      } finally {
        if (active) setChecking(false);
      }
    };
    void check();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needsSetup && !verificationToken) {
      setError("Please verify your owner email with the 6-digit code first.");
      return;
    }
    setSubmitting(true);
    try {
      const endpoint = needsSetup ? "/api/auth/admin/register" : "/api/auth/admin/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          needsSetup
            ? {
                full_name: fullName.trim(),
                email: email.trim(),
                password,
                verification_token: verificationToken,
              }
            : { email: email.trim(), password }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Authentication failed.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex items-center justify-center p-5">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-lg bg-emerald-500 text-zinc-950 font-bold text-base flex items-center justify-center">
            J
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Julz Kiddies Admin OS
          </h1>
          <p className="text-xs text-zinc-400">
            {needsSetup
              ? "First-time setup — create your owner admin account to secure your dashboard."
              : "Sign in to manage products, orders, Terminal Africa pickups, and autopilot marketing."}
          </p>
        </div>

        <div className="flat-card p-6 space-y-4">
          {checking ? (
            <div className="py-8 text-center text-xs font-mono text-zinc-500">
              Checking session...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                {needsSetup ? (
                  <>
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    <span>Create Owner Account</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4 text-emerald-400" />
                    <span>Admin Sign In</span>
                  </>
                )}
              </div>

              {error && (
                <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}

              {needsSetup && (
                <div className="space-y-1">
                  <label className="block text-[11px] text-zinc-400">Owner Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Julz Kiddies Owner"
                    className="flat-input w-full px-3 py-2.5 text-sm"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[11px] text-zinc-400">Email Address</label>
                <div className="flex gap-2">
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (verificationToken || otpSent) resetVerification();
                    }}
                    placeholder="owner@julzkiddies.com"
                    className="flat-input flex-1 px-3 py-2.5 text-sm"
                  />
                  {needsSetup && !verificationToken && (
                    <button
                      type="button"
                      disabled={otpSending}
                      onClick={() => void handleSendOtp()}
                      className="shrink-0 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer disabled:opacity-50"
                    >
                      {otpSending ? "Sending..." : otpSent ? "Resend" : "Send Code"}
                    </button>
                  )}
                </div>
                {needsSetup && verificationToken && (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 pt-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Owner email verified
                  </div>
                )}
              </div>

              {needsSetup && otpSent && !verificationToken && (
                <div className="rounded-lg border border-[#2c2c35] bg-[#16161b] p-3.5 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <MailCheck className="h-3.5 w-3.5 text-emerald-400" /> Enter 6-Digit Email Code
                  </div>
                  {otpInfo && <p className="text-[11px] text-zinc-400">{otpInfo}</p>}
                  {devPreviewCode && (
                    <p className="text-[11px] font-mono text-emerald-300 bg-[#0c0c0e] border border-emerald-500/30 rounded px-2.5 py-1.5">
                      Dev Preview Code: <strong>{devPreviewCode}</strong> (add RESEND_API_KEY for live email)
                    </p>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                      placeholder="123456"
                      maxLength={6}
                      className="flat-input flex-1 px-3 py-2 text-sm font-mono tracking-[0.25em]"
                    />
                    <button
                      type="button"
                      disabled={otpVerifying || otpCode.length !== 6}
                      onClick={() => void handleConfirmOtp()}
                      className="rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-40"
                    >
                      {otpVerifying ? "..." : "Verify"}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[11px] text-zinc-400">Password</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="flat-input w-full px-3 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || (needsSetup && !verificationToken)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {needsSetup
                  ? verificationToken
                    ? "Create Verified Owner Account"
                    : "Verify Email Above to Continue"
                  : "Sign In"}
                {!submitting && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </form>
          )}
        </div>

        <div className="text-center">
          <Link
            href="/store"
            className="text-xs text-zinc-400 hover:text-white underline underline-offset-4"
          >
            ← Open Public Julz Kiddies Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
