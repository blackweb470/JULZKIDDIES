import crypto from "node:crypto";
import { logAutopilotAction, resolveCredentials } from "./db";
import type { BrandSettingsRow } from "./types";

export type MetaCapiEventName =
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout"
  | "Purchase";

export interface MetaCapiUserData {
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  externalId?: string | null;
  clientIpAddress?: string | null;
  clientUserAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
}

export interface MetaCapiCustomData {
  currency?: string;
  value?: number;
  contentIds?: string[];
  contentType?: string;
  numItems?: number;
  orderId?: string;
}

function sha256Hex(normalized: string): string {
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

function hashEmail(val?: string | null): string | undefined {
  const clean = (val || "").trim().toLowerCase();
  return clean && clean.includes("@") ? sha256Hex(clean) : undefined;
}

function hashPhone(val?: string | null): string | undefined {
  const digits = (val || "").replace(/[^0-9]/g, "");
  return digits.length >= 7 ? sha256Hex(digits) : undefined;
}

function hashText(val?: string | null): string | undefined {
  const clean = (val || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return clean ? sha256Hex(clean) : undefined;
}

export function splitFullName(fullName?: string | null): {
  firstName?: string;
  lastName?: string;
} {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  return {
    firstName: parts[0],
    lastName: parts.length > 1 ? parts.slice(1).join(" ") : undefined,
  };
}

export async function sendMetaCapiEvent(params: {
  settings: BrandSettingsRow;
  eventName: MetaCapiEventName;
  eventId: string;
  actionSource: "website" | "chat";
  eventSourceUrl?: string;
  userData: MetaCapiUserData;
  customData?: MetaCapiCustomData;
  adId?: number | null;
}): Promise<boolean> {
  const { settings, eventName, eventId, actionSource, userData, customData } = params;
  const creds = resolveCredentials(settings);
  if (
    settings.execution_mode !== "LIVE" ||
    !settings.meta_pixel_id?.trim() ||
    !creds.metaAccessToken
  ) {
    return false;
  }

  const hashedUserData: Record<string, unknown> = {};
  const em = hashEmail(userData.email);
  const ph = hashPhone(userData.phone);
  const fn = hashText(userData.firstName);
  const ln = hashText(userData.lastName);
  const ct = hashText(userData.city);
  const st = hashText(userData.state);
  const country = hashText(userData.country || "ng");
  const ext = userData.externalId?.trim()
    ? sha256Hex(userData.externalId.trim().toLowerCase())
    : undefined;

  if (em) hashedUserData.em = [em];
  if (ph) hashedUserData.ph = [ph];
  if (fn) hashedUserData.fn = [fn];
  if (ln) hashedUserData.ln = [ln];
  if (ct) hashedUserData.ct = [ct];
  if (st) hashedUserData.st = [st];
  if (country) hashedUserData.country = [country];
  if (ext) hashedUserData.external_id = [ext];
  if (userData.clientIpAddress) hashedUserData.client_ip_address = userData.clientIpAddress;
  if (userData.clientUserAgent) hashedUserData.client_user_agent = userData.clientUserAgent;
  if (userData.fbp) hashedUserData.fbp = userData.fbp;
  if (userData.fbc) hashedUserData.fbc = userData.fbc;

  const customPayload: Record<string, unknown> = {};
  if (customData?.currency) customPayload.currency = customData.currency;
  if (typeof customData?.value === "number") {
    customPayload.value = Number(customData.value.toFixed(2));
  }
  if (customData?.contentIds?.length) customPayload.content_ids = customData.contentIds;
  if (customData?.contentType) customPayload.content_type = customData.contentType;
  if (typeof customData?.numItems === "number") customPayload.num_items = customData.numItems;
  if (customData?.orderId) customPayload.order_id = customData.orderId;

  const eventPayload: Record<string, unknown> = {
    event_name: eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: actionSource,
    user_data: hashedUserData,
  };
  if (params.eventSourceUrl) {
    eventPayload.event_source_url = params.eventSourceUrl;
  }
  if (Object.keys(customPayload).length > 0) {
    eventPayload.custom_data = customPayload;
  }

  try {
    const version = creds.metaApiVersion || "v22.0";
    const res = await fetch(
      `https://graph.facebook.com/${version}/${settings.meta_pixel_id.trim()}/events?access_token=${encodeURIComponent(creds.metaAccessToken)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: [eventPayload] }),
      }
    );
    if (res.ok) {
      logAutopilotAction({
        runId: null,
        actionType: eventName === "Purchase" ? "CAPI_PURCHASE_SENT" : "CAPI_EVENT_SENT",
        adId: params.adId ?? null,
        reasoning: `Sent deduplicated Meta CAPI ${eventName} (${actionSource}, event_id=${eventId}${customData?.value ? `, ${customData.currency || settings.currency} ${customData.value.toFixed(2)}` : ""}).`,
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
