import crypto from "node:crypto";
import {
  findStoreOrderByPaystackRef,
  findStoreOrderByRefOrTracking,
  getRawSettings,
  logAutopilotAction,
  logProjectMemory,
  updateStoreOrderStatus,
} from "./db";
import { markOrderPaidAndBookPickup } from "./fulfillment";
import type { BrandSettingsRow, StoreOrder } from "./types";

export function getPaystackCredentials(settings?: BrandSettingsRow) {
  const s = settings ?? getRawSettings();
  const secretKey =
    s.paystack_secret_key?.trim() || process.env.PAYSTACK_SECRET_KEY?.trim() || null;
  const publicKey =
    s.paystack_public_key?.trim() || process.env.PAYSTACK_PUBLIC_KEY?.trim() || "";
  return { secretKey, publicKey, settings: s };
}

export async function testPaystackConnection(settings?: BrandSettingsRow): Promise<{
  ok: boolean;
  provider: string;
  message: string;
}> {
  const { secretKey } = getPaystackCredentials(settings);
  if (!secretKey) {
    return {
      ok: false,
      provider: "PAYSTACK",
      message: "No Paystack Secret Key saved yet. Add sk_test_... or sk_live_... in Connections → Cloud & Payments.",
    };
  }
  try {
    const res = await fetch("https://api.paystack.co/bank?country=nigeria&perPage=1", {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    if (res.ok) {
      return {
        ok: true,
        provider: "PAYSTACK",
        message: `Connected to Paystack (${secretKey.startsWith("sk_live_") ? "LIVE" : "TEST"} mode). Checkout & webhooks ready.`,
      };
    }
    const text = await res.text();
    return {
      ok: false,
      provider: "PAYSTACK",
      message: `Paystack returned HTTP ${res.status}: ${text.slice(0, 140)}`,
    };
  } catch (err) {
    return {
      ok: false,
      provider: "PAYSTACK",
      message: err instanceof Error ? err.message : "Could not reach Paystack API.",
    };
  }
}

export async function initializePaystackTransaction(params: {
  settings?: BrandSettingsRow;
  order: StoreOrder;
  callbackUrl: string;
}): Promise<{
  authorization_url: string;
  access_code: string;
  reference: string;
  simulated: boolean;
}> {
  const { secretKey, settings: s } = getPaystackCredentials(params.settings);
  const { order, callbackUrl } = params;
  const email =
    order.customer_email?.trim() ||
    `${order.order_ref.toLowerCase()}@guest.julzkiddies.com`;
  const reference = `${order.order_ref}-${Date.now().toString(36).toUpperCase()}`;

  if (!secretKey) {
    if (s.execution_mode === "LIVE") {
      throw new Error("Paystack Secret Key is required in LIVE mode.");
    }
    updateStoreOrderStatus(order.id, { paystack_reference: reference });
    const sep = callbackUrl.includes("?") ? "&" : "?";
    return {
      authorization_url: `${callbackUrl}${sep}reference=${encodeURIComponent(reference)}&simulated=1`,
      access_code: `SIM_${reference}`,
      reference,
      simulated: true,
    };
  }

  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      amount: Math.max(100, Math.round(order.total_cents)), // Paystack amount is in kobo/subunits
      currency: (s.currency || "NGN").toUpperCase(),
      reference,
      callback_url: callbackUrl,
      metadata: {
        order_ref: order.order_ref,
        store_order_id: order.id,
        customer_name: order.customer_name,
      },
    }),
  });

  const json = (await res.json()) as {
    status?: boolean;
    message?: string;
    data?: {
      authorization_url?: string;
      access_code?: string;
      reference?: string;
    };
  };

  if (!res.ok || !json.status || !json.data?.authorization_url) {
    throw new Error(json.message || `Paystack initialize failed (HTTP ${res.status})`);
  }

  const savedRef = json.data.reference || reference;
  updateStoreOrderStatus(order.id, { paystack_reference: savedRef });

  return {
    authorization_url: json.data.authorization_url,
    access_code: json.data.access_code || "",
    reference: savedRef,
    simulated: false,
  };
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signature: string | null,
  secretKey: string
): boolean {
  if (!signature || !secretKey) return false;
  const computed = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(computed.toLowerCase(), "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function verifyPaystackTransaction(params: {
  settings?: BrandSettingsRow;
  reference: string;
  allowSimulated?: boolean;
}): Promise<{
  ok: boolean;
  order: StoreOrder;
  already_paid: boolean;
  simulated: boolean;
  message: string;
}> {
  const { secretKey, settings: s } = getPaystackCredentials(params.settings);
  const reference = params.reference.trim();
  if (!reference) {
    throw new Error("Payment reference is required.");
  }

  const order =
    findStoreOrderByPaystackRef(reference) ??
    findStoreOrderByRefOrTracking(reference);

  if (!order) {
    throw new Error(`No order found for Paystack reference "${reference}".`);
  }

  if (order.status === "PAID" && order.sales_order_id) {
    return {
      ok: true,
      order,
      already_paid: true,
      simulated: !secretKey,
      message: "Payment already verified.",
    };
  }

  if (!secretKey) {
    if (s.execution_mode === "LIVE" || !params.allowSimulated) {
      throw new Error("Paystack Secret Key is required to verify live payments.");
    }
    const fulfilled = await markOrderPaidAndBookPickup({
      orderId: order.id,
      paymentNote: `Paystack SIMULATED (${reference})`,
      paymentReference: reference,
    });
    logAutopilotAction({
      runId: null,
      actionType: "PAYSTACK_PAYMENT_VERIFIED",
      reasoning: `Simulated Paystack verification for ${order.order_ref} (${reference}) — pickup auto-scheduled.`,
    });
    logProjectMemory({
      category: "ORDER_CHANNEL",
      title: `Paystack Verified (SIM): ${order.order_ref}`,
      detail: `Reference: ${reference}. Total: ${(order.total_cents / 100).toFixed(2)}.`,
    });
    return {
      ok: true,
      order: fulfilled.order,
      already_paid: fulfilled.already_paid,
      simulated: true,
      message: "Simulated Paystack payment verified & order confirmed.",
    };
  }

  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${secretKey}` } }
  );
  const json = (await res.json()) as {
    status?: boolean;
    message?: string;
    data?: {
      status?: string;
      amount?: number;
      reference?: string;
      currency?: string;
    };
  };

  if (!res.ok || !json.status || json.data?.status !== "success") {
    throw new Error(
      json.message || `Paystack verification returned status: ${json.data?.status || "failed"}`
    );
  }

  if (Number(json.data.amount || 0) < order.total_cents) {
    throw new Error("Paystack paid amount is less than the verified order total.");
  }

  const fulfilled = await markOrderPaidAndBookPickup({
    orderId: order.id,
    paymentNote: `Paystack VERIFIED (${json.data.reference || reference})`,
    paymentReference: json.data.reference || reference,
  });

  logAutopilotAction({
    runId: null,
    actionType: "PAYSTACK_PAYMENT_VERIFIED",
    reasoning: `Verified LIVE Paystack payment for ${order.order_ref} (${json.data.reference || reference}).`,
  });
  logProjectMemory({
    category: "ORDER_CHANNEL",
    title: `Paystack Verified (LIVE): ${order.order_ref}`,
    detail: `Reference: ${json.data.reference || reference}. Amount: ${(Number(json.data.amount) / 100).toFixed(2)}.`,
  });

  return {
    ok: true,
    order: fulfilled.order,
    already_paid: fulfilled.already_paid,
    simulated: false,
    message: "Paystack payment verified & courier pickup booked!",
  };
}
