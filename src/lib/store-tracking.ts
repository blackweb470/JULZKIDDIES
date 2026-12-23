"use client";

export interface StoreAttribution {
  session_id: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  fbclid: string;
  ad_id: string;
  fbp: string;
  fbc: string;
}

const ATTRIB_COOKIE = "julz_attrib";
const SID_COOKIE = "julz_sid";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

function writeCookie(name: string, value: string, days = 30): void {
  if (typeof document === "undefined") return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function randomToken(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function captureStoreAttribution(): StoreAttribution {
  if (typeof window === "undefined") {
    return {
      session_id: "",
      utm_source: "",
      utm_medium: "",
      utm_campaign: "",
      utm_content: "",
      fbclid: "",
      ad_id: "",
      fbp: "",
      fbc: "",
    };
  }

  let sid = readCookie(SID_COOKIE);
  if (!sid) {
    sid = randomToken("sid");
    writeCookie(SID_COOKIE, sid, 90);
  }

  let fbp = readCookie("_fbp");
  if (!fbp) {
    fbp = `fb.1.${Date.now()}.${Math.floor(1000000000 + Math.random() * 8999999999)}`;
    writeCookie("_fbp", fbp, 90);
  }

  let saved: Partial<StoreAttribution> = {};
  try {
    const raw = readCookie(ATTRIB_COOKIE);
    if (raw) saved = JSON.parse(raw) as Partial<StoreAttribution>;
  } catch {
    saved = {};
  }

  const sp = new URLSearchParams(window.location.search);
  const fbclid = sp.get("fbclid") || saved.fbclid || "";
  let fbc = readCookie("_fbc") || saved.fbc || "";
  if (sp.get("fbclid")) {
    fbc = `fb.1.${Date.now()}.${sp.get("fbclid")}`;
    writeCookie("_fbc", fbc, 90);
  }

  const attrib: StoreAttribution = {
    session_id: sid,
    utm_source: sp.get("utm_source") || saved.utm_source || "",
    utm_medium: sp.get("utm_medium") || saved.utm_medium || "",
    utm_campaign: sp.get("utm_campaign") || saved.utm_campaign || "",
    utm_content: sp.get("utm_content") || saved.utm_content || "",
    fbclid,
    ad_id: sp.get("ad_id") || sp.get("utm_ad_id") || saved.ad_id || "",
    fbp,
    fbc,
  };

  writeCookie(ATTRIB_COOKIE, JSON.stringify(attrib), 30);
  return attrib;
}

let pixelInitializedFor: string | null = null;

export function initMetaPixel(pixelId?: string | null): void {
  if (typeof window === "undefined") return;
  const cleanId = (pixelId || "").trim();
  if (!cleanId || pixelInitializedFor === cleanId) return;
  pixelInitializedFor = cleanId;

  if (!window.fbq) {
    const fbqFn = function (...args: unknown[]) {
      (fbqFn as unknown as { queue: unknown[] }).queue.push(args);
    } as unknown as {
      (...args: unknown[]): void;
      queue: unknown[];
      loaded: boolean;
      version: string;
    };
    fbqFn.queue = [];
    fbqFn.loaded = true;
    fbqFn.version = "2.0";
    window.fbq = fbqFn;
    window._fbq = fbqFn;

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(script);
  }

  window.fbq("init", cleanId);
  window.fbq("track", "PageView");
}

export function generateEventId(prefix = "ev"): string {
  return randomToken(prefix);
}

export function trackStoreEvent(params: {
  eventName: "ViewContent" | "AddToCart" | "InitiateCheckout";
  productId?: number | null;
  valueCents?: number;
  currency?: string;
  contentIds?: string[];
  numItems?: number;
}): string {
  const eventId = generateEventId(params.eventName.toLowerCase());
  if (typeof window === "undefined") return eventId;

  const attrib = captureStoreAttribution();
  const value = params.valueCents ? Number((params.valueCents / 100).toFixed(2)) : undefined;

  if (typeof window.fbq === "function") {
    try {
      window.fbq(
        "track",
        params.eventName,
        {
          currency: params.currency || "NGN",
          value,
          content_ids:
            params.contentIds ?? (params.productId ? [String(params.productId)] : undefined),
          content_type: "product",
          num_items: params.numItems,
        },
        { eventID: eventId }
      );
    } catch {
      // ignore pixel errors
    }
  }

  void fetch("/api/store/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      event_name: params.eventName,
      event_id: eventId,
      session_id: attrib.session_id,
      product_id: params.productId ?? null,
      value_cents: params.valueCents ?? 0,
      content_ids: params.contentIds,
      num_items: params.numItems,
      utm_source: attrib.utm_source,
      utm_medium: attrib.utm_medium,
      utm_campaign: attrib.utm_campaign,
      utm_content: attrib.utm_content,
      fbclid: attrib.fbclid,
      fbp: attrib.fbp,
      fbc: attrib.fbc,
      page_url: window.location.href,
    }),
  }).catch(() => {});

  return eventId;
}
