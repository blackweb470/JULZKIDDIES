"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Loader2, LogOut, MailCheck, Package, Truck, User } from "lucide-react";
import { formatStoreMoney, useStoreCart } from "@/components/StoreCartProvider";

export default function StoreAccountPage() {
  const { customer, customerOrders, refreshCustomer, store } = useStoreCart();
  const currency = store?.brand?.currency || "NGN";

  const [tab, setTab] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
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
        body: JSON.stringify({ email: email.trim(), purpose: "customer_register" }),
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
          purpose: "customer_register",
          code: otpCode.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid verification code.");
        return;
      }
      setVerificationToken(json.verification_token);
      setOtpInfo("Email verified! You can now complete account creation.");
      setDevPreviewCode(null);
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (tab === "REGISTER" && !verificationToken) {
      setError("Please verify your email with the 6-digit code before creating an account.");
      return;
    }
    setSubmitting(true);
    try {
      const endpoint =
        tab === "REGISTER" ? "/api/auth/customer/register" : "/api/auth/customer/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          tab === "REGISTER"
            ? {
                full_name: fullName.trim(),
                phone: phone.trim(),
                email: email.trim(),
                password,
                verification_token: verificationToken,
              }
            : { email: email.trim(), password }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not sign in.");
        return;
      }
      setPassword("");
      resetVerification();
      await refreshCustomer();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/customer/logout", { method: "POST" });
    await refreshCustomer();
  };

  if (customer) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="border border-stone-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 bg-stone-900 text-white flex items-center justify-center font-semibold text-sm">
              {(customer.full_name || customer.email).slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h1 className="text-lg font-semibold text-stone-950">
                {customer.full_name || "Customer Account"}
              </h1>
              <p className="text-xs text-stone-500">
                {customer.email}
                {customer.phone ? ` · ${customer.phone}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 border border-stone-300 bg-white px-4 py-2 text-xs font-medium uppercase tracking-[0.06em] text-stone-800 hover:border-stone-900 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-stone-950 flex items-center gap-2">
              <Package className="h-4 w-4" /> My Order History ({customerOrders.length})
            </h2>
            <Link
              href="/store/track"
              className="text-xs font-medium underline underline-offset-4 text-stone-700 hover:text-stone-950"
            >
              Track Another Shipment →
            </Link>
          </div>

          {customerOrders.length === 0 ? (
            <div className="border border-stone-200 bg-white p-10 text-center space-y-3">
              <p className="text-sm font-medium text-stone-900">No orders yet</p>
              <p className="text-xs text-stone-500">
                Orders placed while signed in (or using {customer.email}) appear here automatically.
              </p>
              <Link
                href="/store/shop"
                className="inline-flex items-center gap-2 bg-stone-900 text-white px-5 py-2.5 text-xs uppercase tracking-[0.08em]"
              >
                Shop Julz Kiddies <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {customerOrders.map((order) => (
                <div
                  key={order.id}
                  className="border border-stone-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-stone-950">
                        {order.order_ref}
                      </span>
                      <span className="font-mono text-[10px] border border-stone-300 bg-[#faf8f5] px-1.5 py-0.5 uppercase">
                        {order.status}
                      </span>
                      <span className="font-mono text-[10px] border border-stone-200 px-1.5 py-0.5 text-stone-600 uppercase">
                        {order.shipping_status}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600">
                      {order.items
                        .map((i) => `${i.quantity}× ${i.product_name} (${i.size})`)
                        .join(", ")}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {order.carrier_name ? `${order.carrier_name} · ` : ""}
                      {order.tracking_number ? `Tracking: ${order.tracking_number} · ` : ""}
                      {order.created_at}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-semibold text-stone-950">
                      {formatStoreMoney(order.total_cents, currency)}
                    </span>
                    <Link
                      href={`/store/track?q=${encodeURIComponent(order.tracking_number || order.order_ref)}`}
                      className="inline-flex items-center gap-1.5 bg-stone-900 text-white px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.06em]"
                    >
                      <Truck className="h-3.5 w-3.5" /> Track
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14 space-y-6">
      <div className="text-center space-y-2">
        <User className="h-7 w-7 mx-auto text-stone-900" />
        <h1 className="text-2xl font-semibold text-stone-950">My Account</h1>
        <p className="text-xs text-stone-600">
          Optional sign-in to save your details and view past order history. You can always checkout as a guest without an account.
        </p>
      </div>

      <div className="border border-stone-200 bg-white">
        <div className="grid grid-cols-2 border-b border-stone-200 text-xs font-medium uppercase tracking-[0.08em]">
          <button
            type="button"
            onClick={() => {
              setTab("LOGIN");
              setError(null);
            }}
            className={`py-3 cursor-pointer ${
              tab === "LOGIN" ? "bg-stone-900 text-white" : "bg-[#faf8f5] text-stone-600"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("REGISTER");
              setError(null);
            }}
            className={`py-3 cursor-pointer ${
              tab === "REGISTER" ? "bg-stone-900 text-white" : "bg-[#faf8f5] text-stone-600"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="border border-stone-900 bg-stone-50 px-3 py-2 text-xs text-stone-900">
              {error}
            </div>
          )}

          {tab === "REGISTER" && (
            <>
              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
                  Full Name *
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full border border-stone-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
                  Phone / WhatsApp
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full border border-stone-300 px-3 py-2.5 text-sm"
                />
              </div>
            </>
          )}

          <div className="space-y-1">
            <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
              Email Address *
            </label>
            <div className="flex gap-2">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (verificationToken || otpSent) resetVerification();
                }}
                placeholder="parent@email.com"
                className="flex-1 border border-stone-300 px-3 py-2.5 text-sm"
              />
              {tab === "REGISTER" && !verificationToken && (
                <button
                  type="button"
                  disabled={otpSending}
                  onClick={() => void handleSendOtp()}
                  className="shrink-0 border border-stone-900 bg-white px-3 py-2 text-[11px] font-medium uppercase tracking-[0.06em] text-stone-900 hover:bg-stone-900 hover:text-white cursor-pointer disabled:opacity-50"
                >
                  {otpSending ? "Sending..." : otpSent ? "Resend" : "Send Code"}
                </button>
              )}
            </div>
            {tab === "REGISTER" && verificationToken && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium pt-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Email verified
              </div>
            )}
          </div>

          {tab === "REGISTER" && otpSent && !verificationToken && (
            <div className="border border-stone-200 bg-[#faf8f5] p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-900">
                <MailCheck className="h-3.5 w-3.5" /> Enter 6-Digit Verification Code
              </div>
              {otpInfo && <p className="text-[11px] text-stone-600">{otpInfo}</p>}
              {devPreviewCode && (
                <p className="text-[11px] font-mono text-stone-800 bg-white border border-stone-300 px-2.5 py-1.5">
                  Dev Preview Code: <strong>{devPreviewCode}</strong> (add RESEND_API_KEY in .env.local for live email)
                </p>
              )}
              <div className="flex gap-2">
                <input
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                  placeholder="123456"
                  maxLength={6}
                  className="flex-1 border border-stone-300 bg-white px-3 py-2 text-sm font-mono tracking-[0.25em]"
                />
                <button
                  type="button"
                  disabled={otpVerifying || otpCode.length !== 6}
                  onClick={() => void handleConfirmOtp()}
                  className="bg-stone-900 text-white px-4 py-2 text-xs font-medium uppercase tracking-[0.08em] cursor-pointer disabled:opacity-40"
                >
                  {otpVerifying ? "Checking..." : "Verify"}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
              Password *
            </label>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full border border-stone-300 px-3 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || (tab === "REGISTER" && !verificationToken)}
            className="w-full inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-4 py-3 text-xs font-medium uppercase tracking-[0.1em] hover:bg-stone-800 cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {tab === "REGISTER"
              ? verificationToken
                ? "Create Verified Account"
                : "Verify Email Above to Continue"
              : "Sign In"}
          </button>
        </form>
      </div>

      <div className="text-center text-xs text-stone-500">
        Just want to track a guest order?{" "}
        <Link href="/store/track" className="text-stone-900 font-medium underline underline-offset-4">
          Track Order Here →
        </Link>
      </div>
    </div>
  );
}
