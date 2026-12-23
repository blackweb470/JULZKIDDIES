import { NextResponse } from "next/server";
import { sanitizeSettingsForClient } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = sanitizeSettingsForClient();
  const base = (s.public_base_url || "").replace(/\/+$/, "");
  const isHttps = base.startsWith("https://");

  return NextResponse.json({
    callback_path: "/api/webhooks/meta",
    callback_url: isHttps ? `${base}/api/webhooks/meta` : null,
    public_base_url: base,
    is_https_ready: isHttps,
    verify_token: s.meta_webhook_verify_token || "starex_verify_token",
    last_webhook_received_at: s.last_webhook_received_at,
    required_subscriptions: {
      instagram_dm: ["messages", "messaging_postbacks", "messaging_referrals"],
      whatsapp: ["messages"],
      instagram_publishing: ["instagram_content_publish", "instagram_basic"],
    },
  });
}
