import "jsr:@supabase/functions-js/edge-runtime.d.ts";

function getAllowedOrigins(): string[] {
  const raw = Deno.env.get("ALLOWED_ORIGINS") || Deno.env.get("ALLOWED_ORIGIN") || "";
  return raw
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function resolveCorsHeaders(req: Request): { allowed: boolean; headers: Record<string, string> } {
  const origin = (req.headers.get("origin") || "").replace(/\/+$/, "");
  const allowedList = getAllowedOrigins();
  if (!origin) {
    // Non-browser server-to-server call
    return { allowed: true, headers: { Vary: "Origin" } };
  }
  const isLocalDev = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowed = allowedList.includes(origin) || (allowedList.length === 0 && isLocalDev);
  if (!allowed) {
    return { allowed: false, headers: { Vary: "Origin" } };
  }
  return {
    allowed: true,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      Vary: "Origin",
    },
  };
}

Deno.serve(async (req: Request) => {
  const cors = resolveCorsHeaders(req);
  if (!cors.allowed) {
    return new Response(
      JSON.stringify({ ok: false, error: "Cross-origin request blocked by CORS policy." }),
      { status: 403, headers: { ...cors.headers, "Content-Type": "application/json" } }
    );
  }
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 204, headers: cors.headers });
  }
  try {
    const url = new URL(req.url);
    let q = (url.searchParams.get("q") || "").trim();
    if (!q && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      q = String(body.q || body.order_ref || body.tracking_number || body.shipment_id || "").trim();
    }
    if (!q || q.length < 3) {
      return new Response(
        JSON.stringify({ ok: false, error: "Provide an order ref (JULZ-...), tracking number, or TShip shipment ID." }),
        { status: 400, headers: { ...cors.headers, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const tshipKey = Deno.env.get("TSHIP_API_KEY") || "";
    const tshipMode = (Deno.env.get("TSHIP_MODE") || "SANDBOX").toUpperCase();
    const tshipBase = tshipMode === "LIVE" ? "https://api.terminal.africa/v1" : "https://sandbox.terminal.africa/v1";

    let orderSummary: Record<string, unknown> | null = null;
    let shipmentId = q;

    if (supabaseUrl && serviceKey) {
      const qs = encodeURIComponent(q);
      const dbRes = await fetch(
        `${supabaseUrl}/rest/v1/store_orders?select=order_ref,status,shipping_status,carrier_name,tracking_number,tship_shipment_id,delivery_city,delivery_state,items_json,created_at&or=(order_ref.ilike.${qs},tracking_number.ilike.${qs},tship_shipment_id.ilike.${qs})&limit=1`,
        { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } }
      );
      if (dbRes.ok) {
        const rows = (await dbRes.json()) as Array<Record<string, unknown>>;
        if (rows[0]) {
          const row = rows[0];
          let items: Array<{ product_name?: string; size?: string; quantity?: number }> = [];
          try { items = JSON.parse(String(row.items_json || "[]")); } catch { items = []; }
          orderSummary = {
            order_ref: row.order_ref,
            status: row.status,
            shipping_status: row.shipping_status,
            carrier_name: row.carrier_name,
            tracking_number: row.tracking_number,
            tship_shipment_id: row.tship_shipment_id,
            delivery_city: row.delivery_city,
            delivery_state: row.delivery_state,
            items: items.map((i) => ({ product_name: i.product_name, size: i.size, quantity: i.quantity })),
            created_at: row.created_at,
          };
          if (row.tship_shipment_id) shipmentId = String(row.tship_shipment_id);
        }
      }
    }

    let tracking: Record<string, unknown>;
    if (tshipKey && shipmentId && !shipmentId.startsWith("SH-SIM-") && !shipmentId.startsWith("JULZ-")) {
      const tRes = await fetch(`${tshipBase}/shipments/track/${encodeURIComponent(shipmentId)}`, {
        headers: { Authorization: `Bearer ${tshipKey}` },
      });
      const tJson = (await tRes.json().catch(() => ({}))) as {
        data?: { status?: string; events?: Array<{ description?: string; created_at?: string }> };
        message?: string;
      };
      tracking = tRes.ok && tJson.data
        ? {
            shipment_id: shipmentId,
            status: tJson.data.status || "IN_TRANSIT",
            events: (tJson.data.events ?? []).map((e) => ({ description: e.description || "Status update", date: e.created_at || "" })),
            simulated: false,
          }
        : {
            shipment_id: shipmentId,
            status: orderSummary ? String(orderSummary.shipping_status || "NOT_BOOKED") : "NOT_FOUND",
            events: [],
            message: tJson.message || `Carrier status lookup HTTP ${tRes.status}`,
            simulated: false,
          };
    } else if (orderSummary) {
      const shipStatus = String(orderSummary.shipping_status || "NOT_BOOKED");
      tracking = {
        shipment_id: orderSummary.tship_shipment_id || null,
        status: shipStatus,
        events: shipStatus === "PICKUP_SCHEDULED"
          ? [
              { description: "Order placed & confirmed by Julz Kiddies", date: orderSummary.created_at },
              { description: "Courier pickup scheduled via Terminal Africa", date: new Date().toISOString() },
            ]
          : [{ description: "Order received — awaiting payment confirmation", date: orderSummary.created_at }],
        simulated: true,
      };
    } else {
      return new Response(
        JSON.stringify({ ok: false, error: "No matching Julz Kiddies order or Terminal Africa shipment found." }),
        { status: 404, headers: { ...cors.headers, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ ok: true, query: q, order: orderSummary, tracking }),
      { status: 200, headers: { ...cors.headers, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Tracking error" }),
      { status: 500, headers: { ...cors.headers, "Content-Type": "application/json" } }
    );
  }
});
