import {
  getAbandonedCartById,
  getDb,
  getRawSettings,
  listAbandonedCarts,
  listAdsWithDetails,
  listProductReviews,
  listProducts,
  listStoreEvents,
  listStoreOrders,
  listVocInsights,
  logAutopilotAction,
  logProjectMemory,
  markAbandonedCartRecoverySent,
  parsePriceDisplayToCents,
  replaceVocInsights,
  resolveCredentials,
} from "./db";
import { callLlmText, extractJsonLoose, resolveProviderForRole } from "./llm";
import type { BrandSettingsRow, GrowthAnalyticsPayload, VocInsight } from "./types";

const SIZE_PROGRESSION = [
  "0-6M",
  "6-12M",
  "12-18M",
  "18-24M",
  "1-2Y",
  "2-3Y",
  "3-4Y",
  "4-5Y",
  "5-6Y",
  "6-7Y",
  "7-8Y",
  "8-9Y",
  "9-10Y",
  "10-11Y",
  "11-12Y",
];

function nextKidSize(size: string): string {
  const clean = size.trim().toUpperCase();
  const idx = SIZE_PROGRESSION.indexOf(clean);
  if (idx >= 0 && idx < SIZE_PROGRESSION.length - 1) {
    return SIZE_PROGRESSION[idx + 1];
  }
  return "Next Size Up";
}

export function estimatePaystackFeeCents(totalCents: number, currency: string): number {
  if (totalCents <= 0) return 0;
  if (currency.toUpperCase() === "NGN") {
    // Paystack Nigeria: 1.5% + ₦100 (waived under ₦2,500), capped at ₦2,000
    const pct = Math.round(totalCents * 0.015);
    const flat = totalCents >= 250_000 ? 10_000 : 0;
    return Math.min(200_000, pct + flat);
  }
  // International: ~3.9% + 100 cents
  return Math.round(totalCents * 0.039) + 100;
}

export function computeGrowthAnalytics(): GrowthAnalyticsPayload {
  const settings = getRawSettings();
  const currency = settings.currency || "NGN";
  const products = listProducts();
  const orders = listStoreOrders(500);
  const paidOrders = orders.filter((o) => o.status === "PAID" || o.status === "SHIPPED");
  const ads = listAdsWithDetails();
  const events = listStoreEvents(1000);
  const carts = listAbandonedCarts(100);
  const reviews = listProductReviews(undefined, 100);
  const vocInsights = listVocInsights(20);

  // 1. Unit Economics (COGS, Payment Fees, Contribution Margin, Blended MER)
  const productMap = new Map(products.map((p) => [p.id, p]));
  const unitsSoldByProduct = new Map<number, number>();

  let grossRevenueCents = 0;
  let totalCogsCents = 0;
  let totalPaymentFeesCents = 0;

  for (const order of paidOrders) {
    grossRevenueCents += order.total_cents;
    let orderCogs = order.cogs_cents || 0;
    if (orderCogs === 0) {
      for (const item of order.items) {
        const prod = productMap.get(item.product_id);
        const unitCost = prod?.cost_cents || Math.round(item.unit_price_cents * 0.5);
        orderCogs += unitCost * item.quantity;
      }
    }
    totalCogsCents += orderCogs;
    const fee =
      order.payment_fee_cents ||
      (order.payment_method === "PAYSTACK"
        ? estimatePaystackFeeCents(order.total_cents, currency)
        : 0);
    totalPaymentFeesCents += fee;

    for (const item of order.items) {
      unitsSoldByProduct.set(
        item.product_id,
        (unitsSoldByProduct.get(item.product_id) || 0) + item.quantity
      );
    }
  }

  // Also include DM/manual sales_orders that aren't already linked to store_orders
  const linkedSalesIds = new Set(
    paidOrders.map((o) => o.sales_order_id).filter((id): id is number => Boolean(id))
  );
  const extraSales = getDb()
    .prepare("SELECT id, product_id, amount_cents, quantity FROM sales_orders")
    .all() as Array<{ id: number; product_id: number | null; amount_cents: number; quantity: number }>;
  for (const s of extraSales) {
    if (linkedSalesIds.has(s.id)) continue;
    grossRevenueCents += s.amount_cents;
    const prod = s.product_id ? productMap.get(s.product_id) : undefined;
    const estCost = prod?.cost_cents
      ? prod.cost_cents * (s.quantity || 1)
      : Math.round(s.amount_cents * 0.5);
    totalCogsCents += estCost;
    if (s.product_id) {
      unitsSoldByProduct.set(
        s.product_id,
        (unitsSoldByProduct.get(s.product_id) || 0) + (s.quantity || 1)
      );
    }
  }

  let totalAdSpendCents = 0;
  for (const ad of ads) {
    if (ad.latest_insight) totalAdSpendCents += ad.latest_insight.spend_cents;
  }

  const netProfitCents =
    grossRevenueCents - totalCogsCents - totalPaymentFeesCents - totalAdSpendCents;
  const profitMarginPct =
    grossRevenueCents > 0
      ? Number(((netProfitCents / grossRevenueCents) * 100).toFixed(1))
      : 0;
  const blendedMer =
    totalAdSpendCents > 0 && grossRevenueCents > 0
      ? Number((grossRevenueCents / totalAdSpendCents).toFixed(2))
      : null;
  const grossMarginRatio =
    grossRevenueCents > 0
      ? (grossRevenueCents - totalCogsCents - totalPaymentFeesCents) / grossRevenueCents
      : 0;
  const breakEvenRoas =
    grossMarginRatio > 0.05 ? Number((1 / grossMarginRatio).toFixed(2)) : null;

  const skuMargins = products
    .map((p) => {
      const priceCents = parsePriceDisplayToCents(p.price_display);
      const costCents = p.cost_cents || Math.round(priceCents * 0.5);
      const marginPct =
        priceCents > 0 ? Number((((priceCents - costCents) / priceCents) * 100).toFixed(1)) : 0;
      const skuBreakEven =
        marginPct > 5 ? Number((100 / marginPct).toFixed(2)) : null;
      return {
        product_id: p.id,
        name: p.name,
        price_cents: priceCents,
        cost_cents: costCents,
        margin_pct: marginPct,
        break_even_roas: skuBreakEven,
        units_sold: unitsSoldByProduct.get(p.id) || 0,
        in_stock: p.in_stock !== false,
      };
    })
    .sort((a, b) => b.margin_pct - a.margin_pct);

  // 2. Funnel, UTM Attribution & CAPI EMQ Readiness
  const viewContent = events.filter((e) => e.event_name === "ViewContent").length;
  const addToCart = events.filter((e) => e.event_name === "AddToCart").length;
  const initiateCheckout = events.filter((e) => e.event_name === "InitiateCheckout").length;
  const purchases = paidOrders.length;
  const capiEventsSent = events.filter((e) => e.capi_sent).length;

  const atcRatePct =
    viewContent > 0 ? Number(((addToCart / viewContent) * 100).toFixed(1)) : 0;
  const checkoutRatePct =
    addToCart > 0 ? Number(((initiateCheckout / addToCart) * 100).toFixed(1)) : 0;
  const purchaseRatePct =
    initiateCheckout > 0 ? Number(((purchases / initiateCheckout) * 100).toFixed(1)) : 0;

  // Estimate EMQ readiness out of 10 based on configured Pixel + CAPI + captured match keys
  let emqScore = 4.0; // base IP + UA + event_id
  if (settings.meta_pixel_id?.trim()) emqScore += 2.0;
  if (events.some((e) => Boolean(e.fbp || e.fbc)) || orders.some((o) => Boolean(o.fbp || o.fbc))) {
    emqScore += 1.5;
  }
  if (orders.some((o) => Boolean(o.customer_phone || o.customer_email))) {
    emqScore += 2.0;
  }
  emqScore = Math.min(9.5, Number(emqScore.toFixed(1)));

  const utmMap = new Map<
    string,
    { source: string; campaign: string; events: number; orders: number; revenue_cents: number }
  >();
  for (const ev of events) {
    const src = ev.utm_source || (ev.fbclid ? "meta_ads" : "direct");
    const camp = ev.utm_campaign || "organic_or_direct";
    const key = `${src}::${camp}`;
    const cur = utmMap.get(key) ?? {
      source: src,
      campaign: camp,
      events: 0,
      orders: 0,
      revenue_cents: 0,
    };
    cur.events += 1;
    utmMap.set(key, cur);
  }
  for (const ord of orders) {
    const src = ord.utm_source || (ord.fbclid ? "meta_ads" : ord.order_source.toLowerCase());
    const camp = ord.utm_campaign || "direct";
    const key = `${src}::${camp}`;
    const cur = utmMap.get(key) ?? {
      source: src,
      campaign: camp,
      events: 0,
      orders: 0,
      revenue_cents: 0,
    };
    cur.orders += 1;
    if (ord.status === "PAID" || ord.status === "SHIPPED") {
      cur.revenue_cents += ord.total_cents;
    }
    utmMap.set(key, cur);
  }
  const utmBreakdown = Array.from(utmMap.values())
    .sort((a, b) => b.revenue_cents - a.revenue_cents || b.events - a.events)
    .slice(0, 12);

  // 3. Creative Video Diagnostics (Hook Rate, Hold Rate, Frequency, Diagnosis)
  const creativeDiagnostics = ads.map((ad) => {
    const ins = ad.latest_insight;
    const spend = ins?.spend_cents ?? 0;
    const impressions = ins?.impressions ?? 0;
    const frequency = Number(ins?.frequency ?? (ins && ins.reach > 0 ? ins.impressions / ins.reach : 0));
    const ctr = Number(ins?.ctr ?? 0);
    const outboundCtr = Number(ins?.outbound_ctr ?? ctr);
    const hookRate = Number(ins?.hook_rate_pct ?? 0);
    const holdRate = Number(ins?.hold_rate_pct ?? 0);

    let diagnosis = "Gathering Data";
    if (impressions >= 300) {
      if (frequency >= 2.8 && ctr < settings.min_ctr_pct * 1.2) {
        diagnosis = "Ad Fatigue — Refresh Creative";
      } else if ((ad.roas ?? 0) >= 2.0) {
        diagnosis = "Scale Winner";
      } else if (ad.format === "REEL_VIDEO" && hookRate > 0 && hookRate < 30) {
        diagnosis = "Weak 3s Hook (<30%) — Rewrite Opening";
      } else if (ad.format === "REEL_VIDEO" && hookRate >= 30 && holdRate > 0 && holdRate < 15) {
        diagnosis = "Good Hook / Weak Hold (<15%) — Fix Body & Offer";
      } else if (ctr < settings.min_ctr_pct) {
        diagnosis = "Low CTR — Test New Visual Angle";
      } else {
        diagnosis = "Healthy — Monitor Conversions";
      }
    }

    return {
      ad_id: ad.id,
      name: ad.name,
      product_name: ad.product_name,
      format: ad.format,
      status: ad.status,
      spend_cents: spend,
      impressions,
      frequency: Number(frequency.toFixed(2)),
      ctr: Number(ctr.toFixed(2)),
      outbound_ctr: Number(outboundCtr.toFixed(2)),
      hook_rate_pct: Number(hookRate.toFixed(1)),
      hold_rate_pct: Number(holdRate.toFixed(1)),
      roas: ad.roas,
      diagnosis,
    };
  });

  // 4. Abandoned Carts
  const openCarts = carts.filter((c) => c.status === "OPEN");
  const recoveredCarts = carts.filter((c) => c.status === "RECOVERED");
  const recoverableCents = openCarts.reduce((sum, c) => sum + c.subtotal_cents, 0);

  // 5. Repeat Buyers, LTV & Kid Size-Up Retention
  const buyerMap = new Map<
    string,
    {
      name: string;
      phone: string;
      ordersCount: number;
      totalSpent: number;
      lastOrderDate: string;
      lastProduct: string;
      lastSize: string;
    }
  >();
  for (const ord of paidOrders) {
    const key = (ord.customer_phone || ord.customer_email || ord.customer_name).trim().toLowerCase();
    if (!key) continue;
    const cur = buyerMap.get(key);
    const firstItem = ord.items[0];
    if (!cur) {
      buyerMap.set(key, {
        name: ord.customer_name,
        phone: ord.customer_phone,
        ordersCount: 1,
        totalSpent: ord.total_cents,
        lastOrderDate: ord.created_at,
        lastProduct: firstItem?.product_name || "Kids Outfit",
        lastSize: firstItem?.size || "5-6Y",
      });
    } else {
      cur.ordersCount += 1;
      cur.totalSpent += ord.total_cents;
      if (ord.created_at > cur.lastOrderDate) {
        cur.lastOrderDate = ord.created_at;
        if (firstItem) {
          cur.lastProduct = firstItem.product_name;
          cur.lastSize = firstItem.size;
        }
      }
    }
  }

  const uniqueBuyers = buyerMap.size;
  const repeatBuyers = Array.from(buyerMap.values()).filter((b) => b.ordersCount >= 2).length;
  const repeatRatePct =
    uniqueBuyers > 0 ? Number(((repeatBuyers / uniqueBuyers) * 100).toFixed(1)) : 0;
  const avgLtvCents =
    uniqueBuyers > 0
      ? Math.round(
          Array.from(buyerMap.values()).reduce((s, b) => s + b.totalSpent, 0) / uniqueBuyers
        )
      : 0;

  const nowMs = Date.now();
  const sizeUpOpportunities = Array.from(buyerMap.values())
    .map((b) => {
      const daysSince = Math.max(
        0,
        Math.floor((nowMs - new Date(b.lastOrderDate).getTime()) / (1000 * 60 * 60 * 24))
      );
      const nextSize = nextKidSize(b.lastSize);
      const cleanPhone = b.phone.replace(/[^0-9]/g, "");
      const msg = encodeURIComponent(
        `Hi ${b.name}! Hope your little one loved the ${b.lastProduct} (${b.lastSize}) from ${settings.brand_name}. We just dropped fresh ${nextSize} pieces — stylish without breaking the bank. Want to see them?`
      );
      return {
        customer_name: b.name,
        customer_phone: b.phone,
        last_product: b.lastProduct,
        last_size: b.lastSize,
        next_size: nextSize,
        days_since_order: daysSince,
        total_spent_cents: b.totalSpent,
        whatsapp_url: cleanPhone ? `https://wa.me/${cleanPhone}?text=${msg}` : `https://wa.me/?text=${msg}`,
      };
    })
    .sort((a, b) => b.days_since_order - a.days_since_order)
    .slice(0, 15);

  // 6. Post-Purchase Survey & Reviews
  const surveyCounts = new Map<string, number>();
  let totalSurveys = 0;
  for (const ord of orders) {
    if (!ord.survey_source?.trim()) continue;
    totalSurveys += 1;
    const key = ord.survey_source.trim();
    surveyCounts.set(key, (surveyCounts.get(key) || 0) + 1);
  }
  const surveyBreakdown = Array.from(surveyCounts.entries())
    .map(([source, count]) => ({
      source,
      count,
      pct: totalSurveys > 0 ? Number(((count / totalSurveys) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1))
      : 0;

  return {
    currency,
    catalog_feed_xml_path: "/api/store/catalog-feed?format=xml",
    catalog_feed_csv_path: "/api/store/catalog-feed?format=csv",
    unit_economics: {
      gross_revenue_cents: grossRevenueCents,
      total_cogs_cents: totalCogsCents,
      total_payment_fees_cents: totalPaymentFeesCents,
      total_ad_spend_cents: totalAdSpendCents,
      net_profit_cents: netProfitCents,
      profit_margin_pct: profitMarginPct,
      blended_mer: blendedMer,
      break_even_roas: breakEvenRoas,
      sku_margins: skuMargins,
    },
    funnel: {
      view_content: viewContent,
      add_to_cart: addToCart,
      initiate_checkout: initiateCheckout,
      purchases,
      atc_rate_pct: atcRatePct,
      checkout_rate_pct: checkoutRatePct,
      purchase_rate_pct: purchaseRatePct,
      capi_events_sent: capiEventsSent,
      emq_readiness_score: emqScore,
      utm_breakdown: utmBreakdown,
    },
    creative_diagnostics: creativeDiagnostics,
    abandoned_carts: {
      open_count: openCarts.length,
      recovered_count: recoveredCarts.length,
      recoverable_cents: recoverableCents,
      items: carts.slice(0, 30),
    },
    retention: {
      unique_buyers: uniqueBuyers,
      repeat_buyers: repeatBuyers,
      repeat_rate_pct: repeatRatePct,
      avg_ltv_cents: avgLtvCents,
      size_up_opportunities: sizeUpOpportunities,
    },
    voc: {
      insights: vocInsights,
      survey_breakdown: surveyBreakdown,
      reviews: reviews.slice(0, 20),
      avg_rating: avgRating,
    },
  };
}

export async function mineVoiceOfCustomer(
  settingsArg?: BrandSettingsRow
): Promise<{ insights: VocInsight[]; provider: string; model: string }> {
  const settings = settingsArg ?? getRawSettings();
  const db = getDb();

  const dmMessages = db
    .prepare(
      `SELECT body, intent_tag FROM conversation_messages
       WHERE direction = 'INBOUND' ORDER BY id DESC LIMIT 60`
    )
    .all() as Array<{ body: string; intent_tag: string }>;

  const reviews = listProductReviews(undefined, 30);
  const surveyNotes = db
    .prepare(
      `SELECT survey_source, survey_note FROM store_orders
       WHERE survey_source != '' ORDER BY id DESC LIMIT 40`
    )
    .all() as Array<{ survey_source: string; survey_note: string }>;

  const fallbackInsights: Array<Omit<VocInsight, "id" | "created_at">> = [
    {
      source_type: "DM_OBJECTION",
      theme: "Age vs. True-to-Size Fit Anxiety",
      customer_quote:
        dmMessages.find((m) => /size|age|fit|small|big/i.test(m.body))?.body ||
        "Will size 5-6Y fit a tall 5-year-old or should I size up?",
      frequency_count: Math.max(
        1,
        dmMessages.filter((m) => /size|age|fit/i.test(m.body)).length
      ),
      recommended_hook:
        "Show a real kid trying on the exact age-size on camera + overlay 'True to age — DM us your child's age for instant sizing'.",
    },
    {
      source_type: "DM_OBJECTION",
      theme: "Delivery Speed & Nationwide Logistics Trust",
      customer_quote:
        dmMessages.find((m) => /deliver|lagos|abuja|ship|days/i.test(m.body))?.body ||
        "How fast can this get to Abuja before Sunday?",
      frequency_count: Math.max(
        1,
        dmMessages.filter((m) => /deliver|ship|days/i.test(m.body)).length
      ),
      recommended_hook:
        "Lead with Terminal Africa doorstep delivery + live tracking number sent immediately after Paystack checkout.",
    },
    {
      source_type: reviews.length > 0 ? "REVIEW" : "DM_OBJECTION",
      theme: "Quality-to-Price Value (Without Breaking the Bank)",
      customer_quote:
        reviews[0]?.body ||
        "Is the cotton thick enough for school & weekend wash cycles at this price?",
      frequency_count: Math.max(1, reviews.length),
      recommended_hook:
        "Close-up macro fabric stretch test: 'Boutique kids quality without breaking the bank — wash after wash.'",
    },
    {
      source_type: "SURVEY",
      theme: "Top Discovery Channel Confirmation",
      customer_quote:
        surveyNotes[0]
          ? `Found via ${surveyNotes[0].survey_source}${surveyNotes[0].survey_note ? ` — "${surveyNotes[0].survey_note}"` : ""}`
          : "Parents discovering outfits via Instagram Reels & WhatsApp referrals",
      frequency_count: Math.max(1, surveyNotes.length),
      recommended_hook:
        "Open Reels with 'The kids outfit every Lagos & Abuja mum is saving this week' to boost shares.",
    },
  ];

  const resolved = resolveProviderForRole(settings, "creative_director");
  let finalItems = fallbackInsights;
  let usedProvider = "SIMULATED";
  let usedModel = "voc-rules";

  if (resolved.provider !== "SIMULATED" && (dmMessages.length > 0 || reviews.length > 0 || surveyNotes.length > 0)) {
    try {
      const res = await callLlmText({
        settings,
        role: "creative_director",
        requireJson: true,
        system: `You are a DTC Voice-of-Customer analyst for "${settings.brand_name}" (affordable, fashionable kids' clothing: "Style without breaking the bank"). Extract exact buyer objections, desires, and high-converting ad hooks from real customer data.`,
        prompt: `Analyze these real customer signals:
Inbound DMs (${dmMessages.length}): ${JSON.stringify(dmMessages.slice(0, 30))}
Product Reviews (${reviews.length}): ${JSON.stringify(reviews.slice(0, 15).map((r) => ({ rating: r.rating, title: r.title, body: r.body })))}
Post-Purchase Surveys (${surveyNotes.length}): ${JSON.stringify(surveyNotes.slice(0, 20))}

Return ONLY JSON:
{
  "insights": [
    {
      "source_type": "DM_OBJECTION" | "REVIEW" | "SURVEY",
      "theme": "short theme title",
      "customer_quote": "exact or representative short customer quote",
      "frequency_count": 3,
      "recommended_hook": "scroll-stopping 3-second ad hook answering this exact point"
    }
  ]
}
Produce 4 to 5 sharp insights.`,
      });
      const parsed = extractJsonLoose<{
        insights?: Array<{
          source_type?: VocInsight["source_type"];
          theme?: string;
          customer_quote?: string;
          frequency_count?: number;
          recommended_hook?: string;
        }>;
      }>(res.text);
      if (parsed?.insights && parsed.insights.length > 0) {
        finalItems = parsed.insights.slice(0, 6).map((item) => ({
          source_type:
            item.source_type === "REVIEW" || item.source_type === "SURVEY"
              ? item.source_type
              : "DM_OBJECTION",
          theme: item.theme?.trim() || "Buyer Objection",
          customer_quote: item.customer_quote?.trim() || "",
          frequency_count: Math.max(1, Number(item.frequency_count) || 1),
          recommended_hook: item.recommended_hook?.trim() || "",
        }));
        usedProvider = res.provider;
        usedModel = res.model;
      }
    } catch {
      // fall back cleanly to deterministic insights
    }
  }

  const saved = replaceVocInsights(finalItems);
  logAutopilotAction({
    runId: null,
    actionType: "VOC_MINED",
    reasoning: `Mined ${saved.length} Voice-of-Customer insights (${usedProvider}/${usedModel}) from DMs, reviews & surveys.`,
  });
  logProjectMemory({
    category: "BRAND_FACT",
    title: `VoC Mined (${saved.length} parent themes)`,
    detail: saved.map((s) => `${s.theme}: ${s.recommended_hook}`).join(" | "),
  });

  return { insights: saved, provider: usedProvider, model: usedModel };
}

export async function sendAbandonedCartRecovery(cartId: number): Promise<{
  ok: boolean;
  sent_via_api: boolean;
  whatsapp_url: string;
  message: string;
}> {
  const cart = getAbandonedCartById(cartId);
  if (!cart) {
    throw new Error("Abandoned cart not found");
  }
  const settings = getRawSettings();
  const creds = resolveCredentials(settings);
  const itemNames = cart.items.map((i) => `${i.quantity}x ${i.product_name} (${i.size})`).join(", ");
  const text = `Hi ${cart.customer_name || "there"}! You left ${itemNames || "your kids' outfits"} in your ${settings.brand_name} bag. Still want us to hold your child's size? Complete checkout or reply here and we'll help right away!`;

  const cleanPhone = cart.customer_phone.replace(/[^0-9]/g, "");
  const whatsappUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;

  let sentViaApi = false;
  if (
    settings.execution_mode === "LIVE" &&
    creds.metaAccessToken &&
    settings.meta_whatsapp_phone_number_id &&
    cleanPhone
  ) {
    try {
      const version = creds.metaApiVersion || "v22.0";
      const res = await fetch(
        `https://graph.facebook.com/${version}/${settings.meta_whatsapp_phone_number_id}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${creds.metaAccessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: cleanPhone,
            type: "text",
            text: { body: text },
          }),
        }
      );
      sentViaApi = res.ok;
    } catch {
      sentViaApi = false;
    }
  }

  markAbandonedCartRecoverySent(cart.id);
  logAutopilotAction({
    runId: null,
    actionType: "ABANDONED_CART_RECOVERED",
    reasoning: `Triggered abandoned cart recovery for ${cart.customer_name || cart.customer_phone || cart.session_id} (${sentViaApi ? "WhatsApp Cloud API sent" : "WhatsApp link prepared"}).`,
  });

  return {
    ok: true,
    sent_via_api: sentViaApi,
    whatsapp_url: whatsappUrl,
    message: sentViaApi
      ? "Recovery message sent via WhatsApp Cloud API."
      : "Recovery logged — tap WhatsApp link to send immediately.",
  };
}
