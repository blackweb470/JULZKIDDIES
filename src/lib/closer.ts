import {
  appendConversationMessage,
  createSalesOrder,
  findOrCreateConversation,
  formatAiContextForPrompt,
  getConversationWithMessages,
  getDb,
  getProductById,
  getRawSettings,
  listProducts,
  logAutopilotAction,
  resolveCredentials,
  updateConversation,
} from "./db";
import { sendMetaCapiEvent, splitFullName } from "./capi";
import { callLlmText, extractJsonLoose, resolveProviderForRole } from "./llm";
import type {
  BrandSettingsRow,
  DealConversation,
  DealMessage,
  DealStage,
  MessageIntent,
} from "./types";

function parsePriceToCents(priceDisplay: string): number {
  const num = parseFloat(priceDisplay.replace(/[^0-9.]/g, ""));
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) : 0;
}

function deterministicClassify(params: {
  settings: BrandSettingsRow;
  conversation: DealConversation;
  inboundText: string;
  hasMedia?: boolean;
}): {
  intent: MessageIntent;
  nextStage: DealStage;
  replyText: string;
  extractedSize?: string;
  estimatedAmountCents?: number;
} {
  const text = params.inboundText.toLowerCase();
  const products = listProducts();
  const product =
    (params.conversation.product_id
      ? getProductById(params.conversation.product_id)
      : null) ?? products[0] ?? null;

  const prodName = product?.name || "this piece";
  const priceText = product?.price_display || "our current drop price";
  const estCents =
    params.conversation.estimated_amount_cents > 0
      ? params.conversation.estimated_amount_cents
      : product
        ? parsePriceToCents(product.price_display)
        : 0;

  const sizeMatch = /\b(xs|small|medium|large|xl|xxl|2xl|s|m|l)\b/i.exec(
    params.inboundText
  );
  const extractedSize = sizeMatch ? sizeMatch[1].toUpperCase() : undefined;

  // ANTI-FRAUD RULE: never auto-set PAID from chat claims — always move to RECEIPT_REVIEW
  if (
    params.hasMedia ||
    /\b(paid|sent|transfer(?:red)?|receipt|proof|payment done|i done pay|debited)\b/.test(
      text
    )
  ) {
    return {
      intent: "PAYMENT_PROOF",
      nextStage: "RECEIPT_REVIEW",
      replyText: `Got it — thank you! Our team is verifying your payment right now and will confirm your order shortly so we can pack your ${prodName}.`,
      extractedSize,
      estimatedAmountCents: estCents,
    };
  }

  if (
    /\b(pay|account|bank|link|checkout|buy|order|lock|want it|send details|take it)\b/.test(
      text
    )
  ) {
    const payInfo =
      params.settings.closer_payment_instructions ||
      "Reply with your delivery city and we'll send our checkout/transfer details.";
    return {
      intent: "READY_TO_BUY",
      nextStage: "PAYMENT_SENT",
      replyText: `Awesome choice! ${prodName} is ${priceText}${extractedSize ? ` (Size ${extractedSize})` : ""}. Here's how to complete your order:\n${payInfo}\n\nSend a screenshot or confirm once paid + drop your delivery address so we can reserve your piece.`,
      extractedSize,
      estimatedAmountCents: estCents,
    };
  }

  if (/\b(size|fit|height|weight|oversized|small|medium|large|xl)\b/.test(text)) {
    return {
      intent: "SIZING_Q",
      nextStage:
        params.conversation.stage === "NEW_LEAD"
          ? "QUALIFYING"
          : params.conversation.stage,
      replyText: `Good question! ${prodName} has a clean relaxed fit. Tell me your height/weight (or usual size) and I'll lock the exact best fit for you — ready to order at ${priceText}?`,
      extractedSize,
      estimatedAmountCents: estCents,
    };
  }

  if (/\b(deliver|shipping|location|lagos|abuja|days|when|cod|pickup)\b/.test(text)) {
    return {
      intent: "DELIVERY_Q",
      nextStage:
        params.conversation.stage === "NEW_LEAD"
          ? "QUALIFYING"
          : params.conversation.stage,
      replyText: `We deliver fast right to your door! Which city/address are you ordering from, and what size of ${prodName} (${priceText}) should I hold for you?`,
      extractedSize,
      estimatedAmountCents: estCents,
    };
  }

  if (/\b(how much|price|cost|hm|available|stock)\b/.test(text)) {
    return {
      intent: "PRICE_CHECK",
      nextStage: "QUALIFYING",
      replyText: `${prodName} is ${priceText} and currently in stock! What size do you usually wear so I can confirm availability before this batch sells out?`,
      extractedSize,
      estimatedAmountCents: estCents,
    };
  }

  return {
    intent: "OTHER",
    nextStage:
      params.conversation.stage === "NEW_LEAD"
        ? "QUALIFYING"
        : params.conversation.stage,
    replyText: `Hey! Thanks for messaging ${params.settings.brand_name}. Are you asking about the ${prodName} (${priceText})? Let me know your size or preferred color and I'll help you lock it in.`,
    extractedSize,
    estimatedAmountCents: estCents,
  };
}

export async function classifyAndDraftCloserReply(params: {
  settings: BrandSettingsRow;
  conversation: DealConversation;
  messages: DealMessage[];
  inboundText: string;
  hasMedia?: boolean;
}): Promise<{
  intent: MessageIntent;
  nextStage: DealStage;
  replyText: string;
  extractedSize?: string;
  extractedAddress?: string;
  estimatedAmountCents?: number;
  provider: string;
  model: string;
}> {
  const fallback = deterministicClassify(params);
  const resolved = resolveProviderForRole(params.settings, "creative_director");
  if (resolved.provider === "SIMULATED") {
    return { ...fallback, provider: "SIMULATED", model: "closer-rules" };
  }

  const product = params.conversation.product_id
    ? getProductById(params.conversation.product_id)
    : listProducts()[0] ?? null;

  const history = params.messages
    .slice(-10)
    .map((m) => `${m.sender_type}: ${m.body}`)
    .join("\n");

  const brandFacts = formatAiContextForPrompt();

  try {
    const res = await callLlmText({
      settings: params.settings,
      role: "creative_director",
      requireJson: true,
      system: `You are the high-converting AI Sales Closer for clothing brand "${params.settings.brand_name}" on ${params.conversation.channel === "WHATSAPP" ? "WhatsApp" : "Instagram DMs"}.
Brand voice: ${params.settings.brand_voice}.
RULES:
- Be concise, warm, human, and natural (2-4 short sentences max, chat style).
- NEVER invent discounts, prices, or policies outside the Brand Knowledge Vault.
- When the customer wants to buy/pay, share the EXACT payment instructions below.
- CRITICAL ANTI-FRAUD RULE: If the customer sends a receipt or claims they paid, NEVER mark nextStage as "PAID" — ALWAYS set nextStage to "RECEIPT_REVIEW" so the business owner verifies the bank alert / payment.`,
      prompt: `Product: ${product ? `${product.name} (${product.price_display}) — ${product.selling_points}` : "Clothing catalog"}
Payment Instructions:\n${params.settings.closer_payment_instructions}
${brandFacts ? `\n${brandFacts}` : ""}

Conversation history:
${history}

Latest customer message${params.hasMedia ? " (includes image/receipt attachment)" : ""}: "${params.inboundText}"

Return ONLY JSON:
{
  "intent": "PRICE_CHECK" | "SIZING_Q" | "DELIVERY_Q" | "READY_TO_BUY" | "PAYMENT_PROOF" | "OBJECTION" | "OTHER",
  "nextStage": "NEW_LEAD" | "QUALIFYING" | "PAYMENT_SENT" | "RECEIPT_REVIEW" | "LOST",
  "replyText": "natural DM/WhatsApp reply",
  "extractedSize": "size if mentioned else empty string",
  "extractedAddress": "delivery address/city if mentioned else empty string",
  "estimatedAmountCents": number
}`,
    });

    const parsed = extractJsonLoose<{
      intent?: MessageIntent;
      nextStage?: DealStage;
      replyText?: string;
      extractedSize?: string;
      extractedAddress?: string;
      estimatedAmountCents?: number;
    }>(res.text);

    if (parsed?.replyText) {
      // Hard enforce anti-fraud: never allow LLM to auto-set PAID
      let safeStage = parsed.nextStage ?? fallback.nextStage;
      if (safeStage === "PAID") safeStage = "RECEIPT_REVIEW";
      if (parsed.intent === "PAYMENT_PROOF" || params.hasMedia) {
        safeStage = "RECEIPT_REVIEW";
      }

      return {
        intent: parsed.intent ?? fallback.intent,
        nextStage: safeStage,
        replyText: parsed.replyText.trim(),
        extractedSize: parsed.extractedSize?.trim() || fallback.extractedSize,
        extractedAddress: parsed.extractedAddress?.trim() || undefined,
        estimatedAmountCents:
          parsed.estimatedAmountCents && parsed.estimatedAmountCents > 0
            ? Math.round(parsed.estimatedAmountCents)
            : fallback.estimatedAmountCents,
        provider: res.provider,
        model: res.model,
      };
    }
  } catch {
    // fallback below
  }

  return { ...fallback, provider: "SIMULATED", model: "closer-rules" };
}

export async function sendOutboundMetaMessage(params: {
  settings: BrandSettingsRow;
  conversation: DealConversation;
  text: string;
}): Promise<{ delivered: boolean; mode: "LIVE" | "SIMULATED"; error?: string }> {
  const { settings, conversation, text } = params;
  const creds = resolveCredentials(settings);

  if (
    settings.execution_mode !== "LIVE" ||
    conversation.external_thread_id.startsWith("sim_") ||
    !creds.metaAccessToken
  ) {
    return { delivered: true, mode: "SIMULATED" };
  }

  const version = creds.metaApiVersion || "v22.0";
  try {
    if (conversation.channel === "WHATSAPP") {
      if (!settings.meta_whatsapp_phone_number_id) {
        return {
          delivered: false,
          mode: "LIVE",
          error: "Missing WhatsApp Phone Number ID in Closer Setup.",
        };
      }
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
            to: conversation.external_thread_id,
            type: "text",
            text: { body: text },
          }),
        }
      );
      if (!res.ok) {
        return { delivered: false, mode: "LIVE", error: await res.text() };
      }
      return { delivered: true, mode: "LIVE" };
    }

    // Instagram DM via Messenger/IG Send API
    if (!creds.metaPageId) {
      return {
        delivered: false,
        mode: "LIVE",
        error: "Missing Facebook Page ID for Instagram Messaging.",
      };
    }
    const res = await fetch(
      `https://graph.facebook.com/${version}/${creds.metaPageId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.metaAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipient: { id: conversation.external_thread_id },
          messaging_type: "RESPONSE",
          message: { text },
        }),
      }
    );
    if (!res.ok) {
      return { delivered: false, mode: "LIVE", error: await res.text() };
    }
    return { delivered: true, mode: "LIVE" };
  } catch (err) {
    return {
      delivered: false,
      mode: "LIVE",
      error: err instanceof Error ? err.message : "Meta Send API error",
    };
  }
}

export async function sendMetaCapiPurchaseEvent(params: {
  settings: BrandSettingsRow;
  amountCents: number;
  externalId: string;
  adId: number | null;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  eventId?: string;
}): Promise<boolean> {
  const { firstName, lastName } = splitFullName(params.customerName);
  return sendMetaCapiEvent({
    settings: params.settings,
    eventName: "Purchase",
    eventId: params.eventId || `chat-${params.externalId}-${Date.now()}`,
    actionSource: "chat",
    adId: params.adId,
    userData: {
      externalId: params.externalId,
      firstName,
      lastName,
      phone: params.customerPhone,
      email: params.customerEmail,
      country: "ng",
    },
    customData: {
      currency: params.settings.currency || "NGN",
      value: params.amountCents / 100,
    },
  });
}

export async function handleInboundCustomerMessage(params: {
  channel: "INSTAGRAM_DM" | "WHATSAPP";
  externalThreadId: string;
  customerName?: string;
  customerHandle?: string;
  body: string;
  mediaUrl?: string | null;
  referredMetaAdId?: string | null;
  adIdOverride?: number | null;
  productIdOverride?: number | null;
  metaMessageId?: string | null;
  triggerAutoReply?: boolean;
}): Promise<{
  conversation: DealConversation;
  inboundMessage: DealMessage;
  outboundMessage: DealMessage | null;
}> {
  const settings = getRawSettings();

  // Attribute to Starex Ad via Meta ad_id referral
  let adId: number | null = params.adIdOverride ?? null;
  let productId: number | null = params.productIdOverride ?? null;
  if (!adId && params.referredMetaAdId) {
    const matched = getDb()
      .prepare("SELECT id, product_id FROM ads WHERE meta_ad_id = ? LIMIT 1")
      .get(params.referredMetaAdId) as
      | { id: number; product_id: number }
      | undefined;
    if (matched) {
      adId = matched.id;
      productId = productId ?? matched.product_id;
    }
  }

  let conversation = findOrCreateConversation({
    channel: params.channel,
    external_thread_id: params.externalThreadId,
    customer_name: params.customerName,
    customer_handle: params.customerHandle,
    referred_meta_ad_id: params.referredMetaAdId ?? null,
    ad_id: adId,
    product_id: productId,
  });

  // Classify inbound message first
  const prior = getConversationWithMessages(conversation.id)!.messages;
  const plan = await classifyAndDraftCloserReply({
    settings,
    conversation,
    messages: prior,
    inboundText: params.body,
    hasMedia: Boolean(params.mediaUrl),
  });

  const inboundMessage = appendConversationMessage({
    conversation_id: conversation.id,
    direction: "INBOUND",
    sender_type: "CUSTOMER",
    body: params.body,
    media_url: params.mediaUrl ?? null,
    intent_tag: plan.intent,
    meta_message_id: params.metaMessageId ?? null,
  });

  // Update stage/extracted lead details (keep PAID immutable if already paid)
  const nextStage =
    conversation.stage === "PAID" ? "PAID" : plan.nextStage;
  conversation = updateConversation(conversation.id, {
    stage: nextStage,
    size_requested: plan.extractedSize || conversation.size_requested,
    delivery_address: plan.extractedAddress || conversation.delivery_address,
    estimated_amount_cents:
      plan.estimatedAmountCents && plan.estimatedAmountCents > 0
        ? plan.estimatedAmountCents
        : conversation.estimated_amount_cents,
  })!;

  let outboundMessage: DealMessage | null = null;
  const shouldAutoReply =
    (params.triggerAutoReply ?? true) &&
    settings.closer_enabled === 1 &&
    conversation.ai_auto_reply &&
    conversation.stage !== "PAID";

  if (shouldAutoReply) {
    await sendOutboundMetaMessage({
      settings,
      conversation,
      text: plan.replyText,
    });
    outboundMessage = appendConversationMessage({
      conversation_id: conversation.id,
      direction: "OUTBOUND",
      sender_type: "AI_CLOSER",
      body: plan.replyText,
      intent_tag: plan.intent,
    });
    logAutopilotAction({
      runId: null,
      actionType: "AI_CLOSER_REPLY",
      adId: conversation.ad_id,
      reasoning: `AI Closer (${plan.provider}) replied to ${conversation.customer_handle} on ${conversation.channel} [${plan.intent} → ${conversation.stage}].`,
    });
  }

  return { conversation, inboundMessage, outboundMessage };
}

export async function confirmDealPaid(params: {
  conversationId: number;
  amountCents: number;
  notes?: string;
  sendConfirmation?: boolean;
  skipCapi?: boolean;
}) {
  const settings = getRawSettings();
  const data = getConversationWithMessages(params.conversationId);
  if (!data) throw new Error("Conversation not found.");

  const { conversation } = data;
  const order = createSalesOrder({
    ad_id: conversation.ad_id,
    product_id: conversation.product_id,
    channel: conversation.channel,
    customer_handle: conversation.customer_handle,
    amount_cents: params.amountCents,
    quantity: 1,
    notes: params.notes || `Closed via AI Closer (${conversation.channel})`,
  });

  const updated = updateConversation(conversation.id, {
    stage: "PAID",
    order_id: order.id,
    estimated_amount_cents: params.amountCents,
  })!;

  logAutopilotAction({
    runId: null,
    actionType: "DEAL_CLOSED",
    adId: conversation.ad_id,
    reasoning: `Confirmed PAID deal #${order.id} ($${(params.amountCents / 100).toFixed(2)}) with ${conversation.customer_handle} on ${conversation.channel}. ROAS updated automatically.`,
    payload: {
      order_id: order.id,
      conversation_id: conversation.id,
      amount_cents: params.amountCents,
    },
  });

  if (params.sendConfirmation !== false) {
    const confirmText = `Payment confirmed! Thank you for ordering from ${settings.brand_name}. We're packing your order now and will share tracking as soon as it ships.`;
    await sendOutboundMetaMessage({ settings, conversation: updated, text: confirmText });
    appendConversationMessage({
      conversation_id: updated.id,
      direction: "OUTBOUND",
      sender_type: "AI_CLOSER",
      body: confirmText,
      intent_tag: "PAYMENT_PROOF",
    });
  }

  const capiSent = params.skipCapi
    ? false
    : await sendMetaCapiPurchaseEvent({
        settings,
        amountCents: params.amountCents,
        externalId: conversation.external_thread_id,
        adId: conversation.ad_id,
        customerName: conversation.customer_name,
        customerPhone:
          conversation.channel === "WHATSAPP" ? conversation.external_thread_id : undefined,
      });

  return { conversation: updated, order, capi_sent: capiSent };
}
