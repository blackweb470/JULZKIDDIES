import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { handleInboundCustomerMessage } from "@/lib/closer";
import { getRawSettings, touchWebhookReceivedAt } from "@/lib/db";

export const dynamic = "force-dynamic";

function verifyMetaSignature(rawBody: string, headerSig: string | null, appSecret: string): boolean {
  if (!headerSig || !headerSig.startsWith("sha256=")) return false;
  const providedHex = headerSig.slice("sha256=".length).trim().toLowerCase();
  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");
  try {
    const a = Buffer.from(providedHex, "hex");
    const b = Buffer.from(expectedHex, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge") ?? "";
  const settings = getRawSettings();
  const expected = settings.meta_webhook_verify_token || "starex_verify_token";

  if (mode === "subscribe" && token === expected) {
    touchWebhookReceivedAt();
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const appSecret = process.env.META_APP_SECRET?.trim() || "";
    if (appSecret) {
      const sig = req.headers.get("x-hub-signature-256");
      if (!verifyMetaSignature(rawBody, sig, appSecret)) {
        return NextResponse.json(
          { error: "Invalid Meta webhook signature (X-Hub-Signature-256)." },
          { status: 401 }
        );
      }
    }

    touchWebhookReceivedAt();
    const payload = JSON.parse(rawBody) as {
      object?: string;
      entry?: Array<{
        messaging?: Array<{
          sender?: { id?: string };
          message?: {
            mid?: string;
            text?: string;
            is_echo?: boolean;
            attachments?: Array<{ payload?: { url?: string } }>;
          };
          referral?: { ad_id?: string };
        }>;
        changes?: Array<{
          field?: string;
          value?: {
            contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
            messages?: Array<{
              id?: string;
              from?: string;
              type?: string;
              text?: { body?: string };
              image?: { id?: string };
              referral?: { source_id?: string };
            }>;
          };
        }>;
      }>;
    };

    const entries = payload.entry ?? [];
    let processed = 0;

    for (const entry of entries) {
      // Instagram DM / Messenger messaging events
      for (const ev of entry.messaging ?? []) {
        if (ev.message?.is_echo) continue;
        const senderId = ev.sender?.id;
        if (!senderId) continue;
        const text = ev.message?.text || "";
        const mediaUrl = ev.message?.attachments?.[0]?.payload?.url ?? null;
        if (!text && !mediaUrl) continue;

        await handleInboundCustomerMessage({
          channel: "INSTAGRAM_DM",
          externalThreadId: senderId,
          customerHandle: `ig_${senderId.slice(-6)}`,
          body: text || "[Sent an image / receipt]",
          mediaUrl,
          referredMetaAdId: ev.referral?.ad_id ?? null,
          metaMessageId: ev.message?.mid ?? null,
          triggerAutoReply: true,
        });
        processed += 1;
      }

      // WhatsApp Cloud API events
      for (const ch of entry.changes ?? []) {
        const val = ch.value;
        if (!val?.messages) continue;
        const contactName = val.contacts?.[0]?.profile?.name || "";
        for (const msg of val.messages) {
          const from = msg.from;
          if (!from) continue;
          const text = msg.text?.body || "";
          const hasImg = msg.type === "image";
          if (!text && !hasImg) continue;

          await handleInboundCustomerMessage({
            channel: "WHATSAPP",
            externalThreadId: from,
            customerName: contactName,
            customerHandle: `+${from.replace(/^\+/, "")}`,
            body: text || "[Sent a payment receipt / image]",
            mediaUrl: hasImg ? `whatsapp-media:${msg.image?.id || "img"}` : null,
            referredMetaAdId: msg.referral?.source_id ?? null,
            metaMessageId: msg.id ?? null,
            triggerAutoReply: true,
          });
          processed += 1;
        }
      }
    }

    return NextResponse.json({ ok: true, processed }, { status: 200 });
  } catch (err) {
    // Always return 200 to Meta so it doesn't disable webhook delivery
    console.error("[Meta Webhook Error]", err);
    return NextResponse.json({ ok: true, error: "logged" }, { status: 200 });
  }
}
