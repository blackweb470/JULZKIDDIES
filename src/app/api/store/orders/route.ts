import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSessionFromRequest } from "@/lib/auth";
import {
  appendConversationMessage,
  createStoreOrder,
  findOrCreateConversation,
  getDb,
  getProductById,
  getPublicProductById,
  getRawSettings,
  listStoreOrders,
  logAutopilotAction,
  logProjectMemory,
  markAbandonedCartRecovered,
  updateConversation,
} from "@/lib/db";
import { estimatePaystackFeeCents } from "@/lib/growth-intelligence";
import {
  hydrateOrdersFromSupabase,
  hydrateProductsFromSupabase,
  upsertStoreOrderInSupabase,
} from "@/lib/supabase-products";
import type { StoreOrderItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const OrderSchema = z.object({
  customer_name: z.string().trim().min(2, "Full name is required").max(120),
  customer_email: z.string().trim().max(120).optional().default(""),
  customer_phone: z.string().trim().min(5, "Phone / WhatsApp number is required").max(40),
  customer_handle: z.string().trim().max(80).optional().default(""),
  delivery_address: z.string().trim().min(5, "Delivery address is required").max(400),
  delivery_city: z.string().trim().max(80).optional().default(""),
  delivery_state: z.string().trim().max(80).optional().default(""),
  delivery_country: z.string().trim().max(4).optional().default("NG"),
  order_source: z
    .enum(["WEBSITE", "INSTAGRAM_DM", "WHATSAPP", "MANUAL"])
    .optional()
    .default("WEBSITE"),
  payment_method: z
    .enum(["PAYSTACK", "BANK_TRANSFER", "PAYMENT_LINK", "CASH_ON_DELIVERY"])
    .optional()
    .default("PAYSTACK"),
  shipping_fee_cents: z.number().int().min(0).max(50_000_000).optional().default(0),
  carrier_name: z.string().trim().max(120).optional().default(""),
  tship_rate_id: z.string().trim().max(120).nullable().optional(),
  tship_parcel_id: z.string().trim().max(120).nullable().optional(),
  tship_delivery_address_id: z.string().trim().max(120).nullable().optional(),
  ad_id: z.union([z.number(), z.string()]).nullable().optional(),
  session_id: z.string().trim().max(120).optional().default(""),
  utm_source: z.string().trim().max(120).optional().default(""),
  utm_medium: z.string().trim().max(120).optional().default(""),
  utm_campaign: z.string().trim().max(160).optional().default(""),
  utm_content: z.string().trim().max(160).optional().default(""),
  fbclid: z.string().trim().max(240).optional().default(""),
  fbp: z.string().trim().max(160).optional().default(""),
  fbc: z.string().trim().max(240).optional().default(""),
  event_id: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(400).optional().default(""),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        size: z.string().trim().min(1).max(20),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, "Bag is empty"),
});

function generateOrderRef(): string {
  const token = crypto.randomBytes(3).toString("hex").toUpperCase().slice(0, 5);
  return `JULZ-${token}`;
}

export async function GET() {
  try {
    await hydrateOrdersFromSupabase();
    return NextResponse.json({ orders: listStoreOrders(100) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await hydrateProductsFromSupabase();
    const raw = await req.json();
    const parsed = OrderSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const settings = getRawSettings();
    const customerSession = getCustomerSessionFromRequest(req);

    // Server-side price & COGS lookup — NEVER trust client-sent item prices
    const verifiedItems: StoreOrderItem[] = [];
    let itemsSubtotalCents = 0;
    let totalCogsCents = 0;
    for (const item of input.items) {
      const product = getPublicProductById(item.product_id);
      if (!product) {
        return NextResponse.json(
          { error: `Product #${item.product_id} is no longer available.` },
          { status: 400 }
        );
      }
      if (!product.in_stock) {
        return NextResponse.json(
          { error: `${product.name} is currently out of stock.` },
          { status: 400 }
        );
      }
      if (product.price_cents <= 0) {
        return NextResponse.json(
          { error: `${product.name} does not have a valid price configured.` },
          { status: 400 }
        );
      }
      itemsSubtotalCents += product.price_cents * item.quantity;
      const fullProd = getProductById(product.id);
      const unitCost = fullProd?.cost_cents || Math.round(product.price_cents * 0.5);
      totalCogsCents += unitCost * item.quantity;
      verifiedItems.push({
        product_id: product.id,
        product_name: product.name,
        image_path: product.image_path,
        size: item.size,
        quantity: item.quantity,
        unit_price_cents: product.price_cents,
      });
    }

    const shippingFeeCents = input.shipping_fee_cents || 0;
    const totalCents = itemsSubtotalCents + shippingFeeCents;
    const paymentFeeCents =
      input.payment_method === "PAYSTACK"
        ? estimatePaystackFeeCents(totalCents, settings.currency || "NGN")
        : 0;

    // Optional ad attribution lookup
    let attributedAdId: number | null = null;
    if (input.ad_id !== null && input.ad_id !== undefined && String(input.ad_id).trim()) {
      const rawAd = String(input.ad_id).trim();
      const db = getDb();
      const numericAd = Number(rawAd);
      if (Number.isInteger(numericAd) && numericAd > 0) {
        const row = db.prepare("SELECT id FROM ads WHERE id = ? LIMIT 1").get(numericAd) as { id: number } | undefined;
        if (row) attributedAdId = row.id;
      }
      if (!attributedAdId) {
        const row = db.prepare("SELECT id FROM ads WHERE meta_ad_id = ? LIMIT 1").get(rawAd) as { id: number } | undefined;
        if (row) attributedAdId = row.id;
      }
    }

    const orderRef = generateOrderRef();
    const curSym = settings.currency === "NGN" ? "₦" : "$";
    const fmt = (c: number) => `${curSym}${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const totalDisplay = fmt(totalCents);
    const itemsSummary = verifiedItems
      .map((i) => `${i.quantity}x ${i.product_name} (Size ${i.size}) — ${fmt(i.unit_price_cents * i.quantity)}`)
      .join("\n");

    // Linked Deals Inbox conversation
    const conv = findOrCreateConversation({
      channel: input.order_source === "INSTAGRAM_DM" ? "INSTAGRAM_DM" : "WHATSAPP",
      external_thread_id: `store_${orderRef}`,
      customer_name: input.customer_name,
      customer_handle: input.customer_handle || input.customer_phone,
      ad_id: attributedAdId,
      product_id: verifiedItems[0].product_id,
    });

    const fullAddr = [input.delivery_address, input.delivery_city, input.delivery_state, input.delivery_country]
      .filter(Boolean)
      .join(", ");

    updateConversation(conv.id, {
      stage: "PAYMENT_SENT",
      estimated_amount_cents: totalCents,
      size_requested: verifiedItems.map((i) => i.size).join(", "),
      delivery_address: fullAddr,
      ai_auto_reply: false,
    });

    appendConversationMessage({
      conversation_id: conv.id,
      direction: "INBOUND",
      sender_type: "CUSTOMER",
      body: `New ${input.order_source} Order ${orderRef}\n${itemsSummary}${shippingFeeCents > 0 ? `\nDelivery (${input.carrier_name || "Terminal Africa"}): ${fmt(shippingFeeCents)}` : ""}\nTotal: ${totalDisplay}\nPayment: ${input.payment_method}\nPhone: ${input.customer_phone}\nAddress: ${fullAddr}${input.notes ? `\nNotes: ${input.notes}` : ""}`,
      intent_tag: "READY_TO_BUY",
    });

    const fbp = input.fbp || req.cookies.get("_fbp")?.value || "";
    const fbc = input.fbc || req.cookies.get("_fbc")?.value || "";
    const eventId = input.event_id || `order_${orderRef}_${Date.now()}`;

    const order = createStoreOrder({
      order_ref: orderRef,
      ad_id: attributedAdId,
      customer_name: input.customer_name,
      customer_email: input.customer_email,
      customer_phone: input.customer_phone,
      customer_handle: input.customer_handle,
      delivery_address: input.delivery_address,
      delivery_city: input.delivery_city,
      delivery_state: input.delivery_state,
      delivery_country: input.delivery_country,
      order_source: input.order_source,
      payment_method: input.payment_method,
      items: verifiedItems,
      shipping_fee_cents: shippingFeeCents,
      carrier_name: input.carrier_name,
      tship_rate_id: input.tship_rate_id ?? null,
      tship_parcel_id: input.tship_parcel_id ?? null,
      tship_delivery_address_id: input.tship_delivery_address_id ?? null,
      total_cents: totalCents,
      utm_source: input.utm_source,
      utm_medium: input.utm_medium,
      utm_campaign: input.utm_campaign,
      utm_content: input.utm_content,
      fbclid: input.fbclid,
      fbp,
      fbc,
      event_id: eventId,
      payment_fee_cents: paymentFeeCents,
      cogs_cents: totalCogsCents,
      customer_user_id: customerSession ? String(customerSession.id) : null,
      conversation_id: conv.id,
      notes: input.notes,
    });

    await upsertStoreOrderInSupabase({
      order_ref: orderRef,
      ad_id: attributedAdId,
      customer_name: input.customer_name,
      customer_email: input.customer_email || "",
      customer_phone: input.customer_phone,
      customer_handle: input.customer_handle || "",
      delivery_address: input.delivery_address,
      delivery_city: input.delivery_city,
      delivery_state: input.delivery_state,
      delivery_country: input.delivery_country,
      order_source: input.order_source,
      payment_method: input.payment_method,
      items_json: JSON.stringify(verifiedItems),
      shipping_fee_cents: shippingFeeCents,
      carrier_name: input.carrier_name || "",
      tship_rate_id: input.tship_rate_id ?? null,
      tship_parcel_id: input.tship_parcel_id ?? null,
      tship_delivery_address_id: input.tship_delivery_address_id ?? null,
      shipping_status: "NOT_BOOKED",
      total_cents: totalCents,
      status: "PENDING",
      payment_fee_cents: paymentFeeCents,
      cogs_cents: totalCogsCents,
      notes: input.notes || "",
    });

    // Auto-mark any matching abandoned cart as RECOVERED
    markAbandonedCartRecovered({
      session_id: input.session_id,
      customer_phone: input.customer_phone,
      order_ref: orderRef,
    });

    logAutopilotAction({
      runId: null,
      actionType: "STORE_ORDER_PLACED",
      adId: attributedAdId,
      reasoning: `Order ${orderRef} (${input.order_source}) placed by ${input.customer_name} — ${totalDisplay}${input.carrier_name ? ` via ${input.carrier_name}` : ""}.`,
      payload: { store_order_id: order.id, order_ref: orderRef, total_cents: totalCents, conversation_id: conv.id },
    });

    logProjectMemory({
      category: "ORDER_CHANNEL",
      title: `Order ${orderRef} via ${input.order_source}`,
      detail: `${verifiedItems.map((i) => `${i.quantity}x ${i.product_name}`).join(", ")} • Total ${totalDisplay} • Carrier: ${input.carrier_name || "Pending"}.`,
      metadata: { order_id: order.id, source: input.order_source, state: input.delivery_state },
    });

    const cleanWa = (settings.whatsapp_number || "").replace(/[^0-9]/g, "");
    const waText = encodeURIComponent(
      `Hi ${settings.brand_name}! I just placed order ${orderRef}:\n${itemsSummary}${input.carrier_name ? `\nCourier: ${input.carrier_name} (${fmt(shippingFeeCents)})` : ""}\nTotal: ${totalDisplay}\nDelivery: ${fullAddr}\nPlease confirm my payment details.`
    );
    const whatsappUrl = cleanWa
      ? `https://wa.me/${cleanWa}?text=${waText}`
      : `https://wa.me/?text=${waText}`;

    return NextResponse.json(
      {
        order,
        payment_instructions: settings.closer_payment_instructions || "",
        whatsapp_url: whatsappUrl,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to place order" },
      { status: 500 }
    );
  }
}
