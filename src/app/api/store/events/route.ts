import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendMetaCapiEvent } from "@/lib/capi";
import { getRawSettings, recordStoreEvent } from "@/lib/db";

export const dynamic = "force-dynamic";

const EventSchema = z.object({
  event_name: z.enum(["ViewContent", "AddToCart", "InitiateCheckout"]),
  event_id: z.string().trim().min(4).max(120).optional(),
  session_id: z.string().trim().max(120).optional().default(""),
  product_id: z.number().int().positive().nullable().optional(),
  value_cents: z.number().int().min(0).max(500_000_000).optional().default(0),
  content_ids: z.array(z.string()).optional(),
  num_items: z.number().int().min(0).max(100).optional(),
  utm_source: z.string().trim().max(120).optional().default(""),
  utm_medium: z.string().trim().max(120).optional().default(""),
  utm_campaign: z.string().trim().max(160).optional().default(""),
  utm_content: z.string().trim().max(160).optional().default(""),
  fbclid: z.string().trim().max(240).optional().default(""),
  fbp: z.string().trim().max(160).optional().default(""),
  fbc: z.string().trim().max(240).optional().default(""),
  page_url: z.string().trim().max(500).optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = EventSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid event payload" }, { status: 400 });
    }
    const d = parsed.data;
    const settings = getRawSettings();
    const eventId = d.event_id || `ev_${crypto.randomBytes(8).toString("hex")}`;
    const fbp = d.fbp || req.cookies.get("_fbp")?.value || "";
    const fbc = d.fbc || req.cookies.get("_fbc")?.value || "";
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      undefined;
    const userAgent = req.headers.get("user-agent") || undefined;

    const capiSent = await sendMetaCapiEvent({
      settings,
      eventName: d.event_name,
      eventId,
      actionSource: "website",
      eventSourceUrl: d.page_url || undefined,
      userData: {
        externalId: d.session_id || undefined,
        clientIpAddress: clientIp,
        clientUserAgent: userAgent,
        fbp: fbp || undefined,
        fbc: fbc || undefined,
        country: "ng",
      },
      customData: {
        currency: settings.currency || "NGN",
        value: d.value_cents > 0 ? d.value_cents / 100 : undefined,
        contentIds:
          d.content_ids && d.content_ids.length > 0
            ? d.content_ids
            : d.product_id
              ? [String(d.product_id)]
              : undefined,
        contentType: "product",
        numItems: d.num_items,
      },
    });

    const saved = recordStoreEvent({
      session_id: d.session_id,
      event_name: d.event_name,
      event_id: eventId,
      product_id: d.product_id ?? null,
      value_cents: d.value_cents,
      currency: settings.currency || "NGN",
      utm_source: d.utm_source,
      utm_medium: d.utm_medium,
      utm_campaign: d.utm_campaign,
      utm_content: d.utm_content,
      fbclid: d.fbclid,
      fbp,
      fbc,
      page_url: d.page_url,
      capi_sent: capiSent,
    });

    return NextResponse.json({
      ok: true,
      event_id: saved.event_id,
      capi_sent: saved.capi_sent,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record event" },
      { status: 500 }
    );
  }
}
