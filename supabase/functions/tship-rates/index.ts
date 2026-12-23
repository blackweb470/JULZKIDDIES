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
      "Access-Control-Allow-Methods": "POST, OPTIONS",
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
    const body = await req.json().catch(() => ({}));
    const state = String(body.delivery_state || "Lagos").trim();
    const city = String(body.delivery_city || "Ikeja").trim();
    const currency = String(body.currency || "NGN").toUpperCase();
    const totalWeightKg = Math.max(0.2, Number(body.total_weight_kg || 0.5));
    const isLagos = state.toLowerCase().includes("lagos");
    const weightFactor = Math.max(1, Math.ceil(totalWeightKg / 1.5));

    const tshipKey = Deno.env.get("TSHIP_API_KEY") || "";
    const tshipMode = (Deno.env.get("TSHIP_MODE") || "SANDBOX").toUpperCase();
    const tshipBase = tshipMode === "LIVE" ? "https://api.terminal.africa/v1" : "https://sandbox.terminal.africa/v1";

    if (tshipKey && body.pickup_address_id && body.delivery_address_id && body.parcel_id) {
      const qs = new URLSearchParams({
        parcel_id: String(body.parcel_id),
        pickup_address: String(body.pickup_address_id),
        delivery_address: String(body.delivery_address_id),
        currency,
      });
      const rRes = await fetch(`${tshipBase}/rates/shipment?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${tshipKey}` },
      });
      if (rRes.ok) {
        const rJson = (await rRes.json()) as { data?: Array<Record<string, unknown>> };
        if (Array.isArray(rJson.data) && rJson.data.length > 0) {
          return new Response(
            JSON.stringify({
              ok: true,
              simulated: false,
              rates: rJson.data.map((r) => ({
                rate_id: String(r.rate_id || ""),
                carrier_name: String(r.carrier_name || "Terminal Africa Carrier"),
                carrier_slug: String(r.carrier_slug || "carrier"),
                amount_cents: Math.round(Number(r.amount || 0) * 100),
                currency: String(r.currency || currency),
                delivery_eta: String(r.delivery_eta || r.delivery_time || "2-4 business days"),
                simulated: false,
              })),
            }),
            { status: 200, headers: { ...cors.headers, "Content-Type": "application/json" } }
          );
        }
      }
    }

    const rates = isLagos
      ? [
          { rate_id: `RT-SIM-GOKADA-${weightFactor}`, carrier_name: "Gokada Express (Same-Day Lagos)", carrier_slug: "gokada", amount_cents: 2500 * 100 * weightFactor, currency, delivery_eta: "Same day (3-6 hrs)", simulated: true },
          { rate_id: `RT-SIM-GIGL-${weightFactor}`, carrier_name: "GIG Logistics", carrier_slug: "gigl", amount_cents: 3200 * 100 * weightFactor, currency, delivery_eta: "1-2 business days", simulated: true },
        ]
      : [
          { rate_id: `RT-SIM-GIGL-${weightFactor}`, carrier_name: `GIG Logistics (${city}, ${state})`, carrier_slug: "gigl", amount_cents: 4500 * 100 * weightFactor, currency, delivery_eta: "2-4 business days", simulated: true },
          { rate_id: `RT-SIM-DHL-${weightFactor}`, carrier_name: "DHL Express Nigeria", carrier_slug: "dhl", amount_cents: 8500 * 100 * weightFactor, currency, delivery_eta: "1-2 business days", simulated: true },
        ];

    return new Response(
      JSON.stringify({ ok: true, simulated: true, rates }),
      { status: 200, headers: { ...cors.headers, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Rate error" }),
      { status: 500, headers: { ...cors.headers, "Content-Type": "application/json" } }
    );
  }
});
