import { sendMetaCapiEvent, splitFullName } from "./capi";
import { confirmDealPaid } from "./closer";
import {
  createSalesOrder,
  getRawSettings,
  getStoreOrderById,
  logAutopilotAction,
  logProjectMemory,
  markAbandonedCartRecovered,
  updateStoreOrderStatus,
} from "./db";
import { arrangePickup } from "./tship";
import type { StoreOrder } from "./types";

export async function markOrderPaidAndBookPickup(params: {
  orderId: number;
  paymentNote?: string;
  paymentReference?: string | null;
}): Promise<{
  order: StoreOrder;
  already_paid: boolean;
  capi_sent: boolean;
}> {
  const order = getStoreOrderById(params.orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  // Idempotent guard — never double-count paid orders or double-book pickup
  if (order.status === "PAID" && order.sales_order_id) {
    return {
      order,
      already_paid: true,
      capi_sent: false,
    };
  }

  let salesOrderId: number;
  let capiSent = false;
  const noteText =
    params.paymentNote ||
    `Storefront Order ${order.order_ref} (${order.order_source}, ${order.payment_method})`;

  if (order.conversation_id) {
    const result = await confirmDealPaid({
      conversationId: order.conversation_id,
      amountCents: order.total_cents,
      notes: noteText,
      sendConfirmation: false,
      skipCapi: order.order_source === "WEBSITE",
    });
    salesOrderId = result.order.id;
    capiSent = result.capi_sent;
  } else {
    const totalQty = order.items.reduce((acc, i) => acc + i.quantity, 0) || 1;
    const salesOrder = createSalesOrder({
      ad_id: order.ad_id,
      product_id: order.items[0]?.product_id ?? null,
      channel: order.order_source === "INSTAGRAM_DM" ? "INSTAGRAM_DM" : "WHATSAPP",
      customer_handle: order.customer_handle || order.customer_phone,
      amount_cents: order.total_cents,
      quantity: totalQty,
      notes: noteText,
    });
    salesOrderId = salesOrder.id;

    logAutopilotAction({
      runId: null,
      actionType: "DEAL_CLOSED",
      adId: order.ad_id,
      reasoning: `Confirmed PAID order ${order.order_ref} (${(order.total_cents / 100).toFixed(2)}). ROAS updated automatically.`,
      payload: {
        store_order_id: order.id,
        sales_order_id: salesOrderId,
        amount_cents: order.total_cents,
      },
    });
  }

  // Fire deduplicated high-EMQ Meta CAPI Purchase event for website orders
  if (order.order_source === "WEBSITE" || !capiSent) {
    const settings = getRawSettings();
    const { firstName, lastName } = splitFullName(order.customer_name);
    const webCapi = await sendMetaCapiEvent({
      settings,
      eventName: "Purchase",
      eventId: order.event_id || `order-${order.order_ref}`,
      actionSource: order.order_source === "WEBSITE" ? "website" : "chat",
      adId: order.ad_id,
      userData: {
        email: order.customer_email,
        phone: order.customer_phone,
        firstName,
        lastName,
        city: order.delivery_city,
        state: order.delivery_state,
        country: order.delivery_country || "ng",
        externalId: order.order_ref,
        fbp: order.fbp || undefined,
        fbc: order.fbc || undefined,
      },
      customData: {
        currency: settings.currency || "NGN",
        value: order.total_cents / 100,
        contentIds: order.items.map((i) => String(i.product_id)),
        contentType: "product",
        numItems: order.items.reduce((s, i) => s + i.quantity, 0),
        orderId: order.order_ref,
      },
    });
    capiSent = capiSent || webCapi;
  }

  // Mark any matching abandoned cart as RECOVERED
  markAbandonedCartRecovered({
    customer_phone: order.customer_phone,
    order_ref: order.order_ref,
  });

  // Auto-book Terminal Africa courier pickup when customer selected a rate at checkout
  let shipmentId = order.tship_shipment_id;
  let trackingNumber = order.tracking_number;
  let shippingStatus = order.shipping_status;

  if (order.tship_rate_id && shippingStatus !== "PICKUP_SCHEDULED") {
    try {
      const pickup = await arrangePickup({
        rateId: order.tship_rate_id,
        pickupOption: "pickup",
      });
      shipmentId = pickup.shipment_id;
      trackingNumber = pickup.tracking_number;
      shippingStatus = "PICKUP_SCHEDULED";

      logAutopilotAction({
        runId: null,
        actionType: "SHIPMENT_BOOKED",
        reasoning: `Auto-booked Terminal Africa pickup for ${order.order_ref} (${order.carrier_name || "TShip"}). Tracking: ${trackingNumber}.`,
      });
      logProjectMemory({
        category: "LOGISTICS",
        title: `Auto-Pickup Scheduled: ${order.order_ref}`,
        detail: `Carrier: ${order.carrier_name || "TShip"}. Tracking: ${trackingNumber} (${pickup.simulated ? "SIM" : "LIVE"}).`,
      });
    } catch (shipErr) {
      console.error("[TShip auto-pickup error]:", shipErr);
      shippingStatus = "FAILED";
    }
  }

  const updated = updateStoreOrderStatus(order.id, {
    status: "PAID",
    sales_order_id: salesOrderId,
    tship_shipment_id: shipmentId,
    tracking_number: trackingNumber,
    shipping_status: shippingStatus,
    paystack_reference: params.paymentReference ?? order.paystack_reference ?? null,
    paid_at: new Date().toISOString(),
  })!;

  return {
    order: updated,
    already_paid: false,
    capi_sent: capiSent,
  };
}
