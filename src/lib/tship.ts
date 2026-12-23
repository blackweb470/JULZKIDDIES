import { getDb, getRawSettings } from "./db";
import type { BrandSettingsRow, ShippingRateOption } from "./types";

const FALLBACK_NG_STATES = [
  { name: "Lagos", isoCode: "LA", cities: ["Ikeja", "Lekki", "Victoria Island", "Yaba", "Surulere", "Ajah", "Gbagada"] },
  { name: "Abuja (FCT)", isoCode: "FC", cities: ["Wuse", "Garki", "Maitama", "Gwarinpa", "Lugbe"] },
  { name: "Rivers", isoCode: "RI", cities: ["Port Harcourt", "Obio-Akpor", "Eleme"] },
  { name: "Oyo", isoCode: "OY", cities: ["Ibadan", "Ogbomosho", "Oyo"] },
  { name: "Ogun", isoCode: "OG", cities: ["Abeokuta", "Sango Ota", "Mowe", "Ijebu Ode"] },
  { name: "Kano", isoCode: "KN", cities: ["Kano Municipal", "Nassarawa", "Fagge"] },
  { name: "Enugu", isoCode: "EN", cities: ["Enugu", "Nsukka"] },
  { name: "Delta", isoCode: "DE", cities: ["Asaba", "Warri", "Sapele"] },
  { name: "Edo", isoCode: "ED", cities: ["Benin City", "Ekpoma"] },
  { name: "Kaduna", isoCode: "KD", cities: ["Kaduna", "Zaria"] },
];

function getTshipCredentials(settings?: BrandSettingsRow) {
  const s = settings ?? getRawSettings();
  const apiKey = s.tship_api_key?.trim() || process.env.TSHIP_API_KEY?.trim() || null;
  const envMode = process.env.TSHIP_MODE?.trim().toUpperCase();
  const mode: "LIVE" | "SANDBOX" =
    apiKey?.startsWith("sk_live_")
      ? "LIVE"
      : apiKey?.startsWith("sk_test_")
        ? "SANDBOX"
        : s.tship_mode === "LIVE" || envMode === "LIVE"
          ? "LIVE"
          : "SANDBOX";
  const baseUrl =
    mode === "LIVE"
      ? "https://api.terminal.africa/v1"
      : "https://sandbox.terminal.africa/v1";
  return { apiKey, mode, baseUrl, settings: s };
}

function splitName(fullName: string): { first_name: string; last_name: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first_name: "Customer", last_name: "Julz" };
  if (parts.length === 1) return { first_name: parts[0], last_name: "Customer" };
  return { first_name: parts[0], last_name: parts.slice(1).join(" ") };
}

export async function testTshipConnection(settings?: BrandSettingsRow): Promise<{
  ok: boolean;
  provider: string;
  mode: string;
  message: string;
}> {
  const { apiKey, mode, baseUrl } = getTshipCredentials(settings);
  if (!apiKey) {
    return {
      ok: false,
      provider: "TSHIP",
      mode,
      message: "No Terminal Africa (TShip) API key saved yet. Storefront is currently using realistic simulated carrier rates.",
    };
  }

  try {
    const res = await fetch(`${baseUrl}/states?country_code=NG`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (res.ok) {
      return {
        ok: true,
        provider: "TSHIP",
        mode,
        message: `Connected to Terminal Africa (${mode}) at ${baseUrl}. Live courier rates & pickups ready.`,
      };
    }
    const text = await res.text();
    return {
      ok: false,
      provider: "TSHIP",
      mode,
      message: `Terminal Africa returned HTTP ${res.status}: ${text.slice(0, 140)}`,
    };
  } catch (err) {
    return {
      ok: false,
      provider: "TSHIP",
      mode,
      message: err instanceof Error ? err.message : "Could not reach Terminal Africa API.",
    };
  }
}

export async function getStates(
  settings?: BrandSettingsRow,
  countryCode = "NG"
): Promise<Array<{ name: string; isoCode: string }>> {
  const { apiKey, baseUrl } = getTshipCredentials(settings);
  if (apiKey) {
    try {
      const res = await fetch(
        `${baseUrl}/states?country_code=${encodeURIComponent(countryCode)}`,
        { headers: { Authorization: `Bearer ${apiKey}` } }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{ name?: string; isoCode?: string }>;
        };
        if (Array.isArray(json.data) && json.data.length > 0) {
          return json.data.map((st) => ({
            name: st.name || "",
            isoCode: st.isoCode || st.name || "",
          }));
        }
      }
    } catch {
      // fall through to curated list
    }
  }
  return FALLBACK_NG_STATES.map((s) => ({ name: s.name, isoCode: s.isoCode }));
}

export async function getCities(
  settings?: BrandSettingsRow,
  countryCode = "NG",
  stateCode?: string
): Promise<string[]> {
  const { apiKey, baseUrl } = getTshipCredentials(settings);
  if (apiKey) {
    try {
      const qs = new URLSearchParams({ country_code: countryCode });
      if (stateCode) qs.set("state_code", stateCode);
      const res = await fetch(`${baseUrl}/cities?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{ name?: string } | string>;
        };
        if (Array.isArray(json.data) && json.data.length > 0) {
          return json.data
            .map((c) => (typeof c === "string" ? c : c.name || ""))
            .filter(Boolean);
        }
      }
    } catch {
      // fall through
    }
  }
  if (stateCode) {
    const match = FALLBACK_NG_STATES.find(
      (s) =>
        s.isoCode.toLowerCase() === stateCode.toLowerCase() ||
        s.name.toLowerCase() === stateCode.toLowerCase()
    );
    if (match) return match.cities;
  }
  return FALLBACK_NG_STATES.flatMap((s) => s.cities);
}

async function createAddress(
  baseUrl: string,
  apiKey: string,
  addr: {
    name: string;
    email: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    country: string;
    zip?: string;
  }
): Promise<string> {
  const { first_name, last_name } = splitName(addr.name);
  const res = await fetch(`${baseUrl}/addresses`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      first_name,
      last_name,
      email: addr.email || "orders@julzkiddies.com",
      phone: addr.phone,
      line1: addr.line1,
      city: addr.city,
      state: addr.state,
      country: addr.country || "NG",
      zip: addr.zip || "100001",
    }),
  });
  const json = (await res.json()) as { data?: { address_id?: string }; message?: string };
  if (!res.ok || !json.data?.address_id) {
    throw new Error(json.message || `TShip address creation failed (HTTP ${res.status})`);
  }
  return json.data.address_id;
}

export async function ensurePickupAddress(settings?: BrandSettingsRow): Promise<string> {
  const { apiKey, baseUrl, settings: s } = getTshipCredentials(settings);
  if (s.tship_pickup_address_id?.trim()) return s.tship_pickup_address_id.trim();
  if (!apiKey) throw new Error("TShip API key required to register pickup address.");

  const addressId = await createAddress(baseUrl, apiKey, {
    name: s.store_pickup_name || "Julz Kiddies Dispatch",
    email: s.store_pickup_email || "orders@julzkiddies.com",
    phone: s.store_pickup_phone || "+2348000000000",
    line1: s.store_pickup_line1 || "Ikeja Main Road",
    city: s.store_pickup_city || "Ikeja",
    state: s.store_pickup_state || "Lagos",
    country: s.store_pickup_country || "NG",
    zip: s.store_pickup_zip || "100001",
  });

  getDb()
    .prepare("UPDATE brand_settings SET tship_pickup_address_id = ? WHERE id = 1")
    .run(addressId);
  return addressId;
}

export async function ensurePackagingId(settings?: BrandSettingsRow): Promise<string> {
  const { apiKey, baseUrl, settings: s } = getTshipCredentials(settings);
  if (s.tship_packaging_id?.trim()) return s.tship_packaging_id.trim();
  if (!apiKey) throw new Error("TShip API key required for packaging.");

  const listRes = await fetch(`${baseUrl}/packaging?perPage=5`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (listRes.ok) {
    const json = (await listRes.json()) as {
      data?: { packaging?: Array<{ packaging_id?: string }> } | Array<{ packaging_id?: string }>;
    };
    const arr = Array.isArray(json.data) ? json.data : json.data?.packaging ?? [];
    const existing = arr.find((p) => p.packaging_id)?.packaging_id;
    if (existing) {
      getDb().prepare("UPDATE brand_settings SET tship_packaging_id = ? WHERE id = 1").run(existing);
      return existing;
    }
  }

  const createRes = await fetch(`${baseUrl}/packaging`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Julz Kiddies Apparel Box",
      type: "box",
      size_unit: "cm",
      length: 30,
      width: 24,
      height: 12,
      weight: 0.2,
      weight_unit: "kg",
    }),
  });
  const created = (await createRes.json()) as { data?: { packaging_id?: string }; message?: string };
  if (!createRes.ok || !created.data?.packaging_id) {
    throw new Error(created.message || "Could not create default TShip packaging.");
  }
  getDb()
    .prepare("UPDATE brand_settings SET tship_packaging_id = ? WHERE id = 1")
    .run(created.data.packaging_id);
  return created.data.packaging_id;
}

function buildSimulatedRates(params: {
  state: string;
  city: string;
  currency: string;
  totalWeightKg: number;
}): ShippingRateOption[] {
  const isLagos = params.state.toLowerCase().includes("lagos");
  const isNgn = params.currency.toUpperCase() === "NGN";
  const weightFactor = Math.max(1, Math.ceil(params.totalWeightKg / 1.5));
  const simParcelId = `PR-SIM-${Date.now().toString(36).toUpperCase()}`;
  const simAddrId = `AD-SIM-${Date.now().toString(36).toUpperCase()}`;

  if (isNgn) {
    const rates: ShippingRateOption[] = isLagos
      ? [
          {
            rate_id: `RT-SIM-GOKADA-${weightFactor}`,
            carrier_name: "Gokada Express (Same-Day Lagos)",
            carrier_slug: "gokada",
            carrier_logo: null,
            amount_cents: 2500 * 100 * weightFactor,
            currency: "NGN",
            delivery_eta: "Same day (3–6 hrs)",
            pickup_options: ["pickup", "priority_pickup"],
            parcel_id: simParcelId,
            delivery_address_id: simAddrId,
            simulated: true,
          },
          {
            rate_id: `RT-SIM-GIGL-${weightFactor}`,
            carrier_name: "GIG Logistics",
            carrier_slug: "gigl",
            carrier_logo: null,
            amount_cents: 3200 * 100 * weightFactor,
            currency: "NGN",
            delivery_eta: "1–2 business days",
            pickup_options: ["pickup", "dropoff"],
            parcel_id: simParcelId,
            delivery_address_id: simAddrId,
            simulated: true,
          },
        ]
      : [
          {
            rate_id: `RT-SIM-GIGL-${weightFactor}`,
            carrier_name: "GIG Logistics (Nationwide)",
            carrier_slug: "gigl",
            carrier_logo: null,
            amount_cents: 4500 * 100 * weightFactor,
            currency: "NGN",
            delivery_eta: "2–4 business days",
            pickup_options: ["pickup", "dropoff"],
            parcel_id: simParcelId,
            delivery_address_id: simAddrId,
            simulated: true,
          },
          {
            rate_id: `RT-SIM-DHL-${weightFactor}`,
            carrier_name: "DHL Express Nigeria",
            carrier_slug: "dhl",
            carrier_logo: null,
            amount_cents: 8500 * 100 * weightFactor,
            currency: "NGN",
            delivery_eta: "1–2 business days",
            pickup_options: ["pickup"],
            parcel_id: simParcelId,
            delivery_address_id: simAddrId,
            simulated: true,
          },
        ];
    return rates;
  }

  return [
    {
      rate_id: `RT-SIM-STANDARD-${weightFactor}`,
      carrier_name: isLagos ? "Local Dispatch Rider (TShip)" : "GIG Logistics (TShip)",
      carrier_slug: isLagos ? "local-rider" : "gigl",
      carrier_logo: null,
      amount_cents: (isLagos ? 300 : 500) * weightFactor,
      currency: params.currency || "NGN",
      delivery_eta: isLagos ? "Same day – 1 day" : "2–4 business days",
      pickup_options: ["pickup"],
      parcel_id: simParcelId,
      delivery_address_id: simAddrId,
      simulated: true,
    },
    {
      rate_id: `RT-SIM-DHL-${weightFactor}`,
      carrier_name: "DHL Express (TShip)",
      carrier_slug: "dhl",
      carrier_logo: null,
      amount_cents: 1200 * weightFactor,
      currency: params.currency || "NGN",
      delivery_eta: "1–2 business days",
      pickup_options: ["pickup"],
      parcel_id: simParcelId,
      delivery_address_id: simAddrId,
      simulated: true,
    },
  ];
}

export async function getShippingRates(params: {
  settings?: BrandSettingsRow;
  customer: {
    name: string;
    email?: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    country?: string;
    zip?: string;
  };
  items: Array<{
    name: string;
    description?: string;
    value_cents: number;
    weight_kg: number;
    quantity: number;
  }>;
}): Promise<{ rates: ShippingRateOption[]; simulated: boolean; message?: string }> {
  const { apiKey, baseUrl, settings: s } = getTshipCredentials(params.settings);
  const currency = s.currency || "NGN";
  const totalWeightKg = Math.max(
    0.2,
    params.items.reduce((sum, i) => sum + (i.weight_kg || 0.5) * i.quantity, 0)
  );

  if (!apiKey) {
    return {
      rates: buildSimulatedRates({
        state: params.customer.state,
        city: params.customer.city,
        currency,
        totalWeightKg,
      }),
      simulated: true,
      message: "Using estimated Terminal Africa rates (add TShip API Key in Connections for live courier quotes).",
    };
  }

  try {
    const pickupAddressId = await ensurePickupAddress(s);
    const packagingId = await ensurePackagingId(s);
    const deliveryAddressId = await createAddress(baseUrl, apiKey, {
      name: params.customer.name,
      email: params.customer.email || "customer@julzkiddies.com",
      phone: params.customer.phone,
      line1: params.customer.line1,
      city: params.customer.city,
      state: params.customer.state,
      country: params.customer.country || "NG",
      zip: params.customer.zip || "100001",
    });

    const parcelRes = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        description: `Julz Kiddies order (${params.items.length} item line(s))`,
        packaging: packagingId,
        weight_unit: "kg",
        items: params.items.map((item) => ({
          name: item.name.slice(0, 60),
          description: (item.description || item.name).slice(0, 120),
          type: "parcel",
          currency,
          value: Math.max(1, Math.round(item.value_cents / 100)),
          weight: Math.max(0.1, Number((item.weight_kg || 0.5).toFixed(2))),
          quantity: item.quantity,
        })),
      }),
    });
    const parcelJson = (await parcelRes.json()) as {
      data?: { parcel_id?: string };
      message?: string;
    };
    if (!parcelRes.ok || !parcelJson.data?.parcel_id) {
      throw new Error(parcelJson.message || `TShip parcel failed (HTTP ${parcelRes.status})`);
    }
    const parcelId = parcelJson.data.parcel_id;

    const qs = new URLSearchParams({
      parcel_id: parcelId,
      pickup_address: pickupAddressId,
      delivery_address: deliveryAddressId,
      currency,
    });
    const ratesRes = await fetch(`${baseUrl}/rates/shipment?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const ratesJson = (await ratesRes.json()) as {
      data?: Array<{
        rate_id?: string;
        carrier_name?: string;
        carrier_slug?: string;
        carrier_logo?: string;
        amount?: number;
        currency?: string;
        delivery_time?: string;
        delivery_eta?: string;
        pickup_options?: string[];
      }>;
      message?: string;
    };
    if (!ratesRes.ok || !Array.isArray(ratesJson.data)) {
      throw new Error(ratesJson.message || `TShip rates failed (HTTP ${ratesRes.status})`);
    }

    const mapped: ShippingRateOption[] = ratesJson.data
      .filter((r) => r.rate_id && typeof r.amount === "number")
      .map((r) => ({
        rate_id: String(r.rate_id),
        carrier_name: String(r.carrier_name || "Terminal Africa Carrier"),
        carrier_slug: String(r.carrier_slug || "carrier"),
        carrier_logo: r.carrier_logo ?? null,
        amount_cents: Math.round(Number(r.amount) * 100),
        currency: String(r.currency || currency),
        delivery_eta: String(r.delivery_eta || r.delivery_time || "2–4 business days"),
        pickup_options: Array.isArray(r.pickup_options) ? r.pickup_options : ["pickup"],
        parcel_id: parcelId,
        delivery_address_id: deliveryAddressId,
        simulated: false,
      }));

    if (mapped.length === 0) {
      return {
        rates: buildSimulatedRates({
          state: params.customer.state,
          city: params.customer.city,
          currency,
          totalWeightKg,
        }),
        simulated: true,
        message: "No live rates returned for this address yet; showing fallback estimates.",
      };
    }

    return { rates: mapped, simulated: false };
  } catch (err) {
    return {
      rates: buildSimulatedRates({
        state: params.customer.state,
        city: params.customer.city,
        currency,
        totalWeightKg,
      }),
      simulated: true,
      message: `Live TShip fallback: ${err instanceof Error ? err.message : "quote error"}`,
    };
  }
}

export async function arrangePickup(params: {
  settings?: BrandSettingsRow;
  rateId: string;
  pickupOption?: string;
  shipmentId?: string | null;
  cashToCollect?: number;
}): Promise<{
  ok: boolean;
  shipment_id: string;
  tracking_number: string;
  status: "PICKUP_SCHEDULED";
  simulated: boolean;
  message: string;
}> {
  const { apiKey, baseUrl } = getTshipCredentials(params.settings);
  if (!apiKey || params.rateId.startsWith("RT-SIM-")) {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    return {
      ok: true,
      shipment_id: `SH-SIM-${code}`,
      tracking_number: `TRK-JULZ-${code}`,
      status: "PICKUP_SCHEDULED",
      simulated: true,
      message: "Pickup scheduled in Terminal Africa simulation mode.",
    };
  }

  const res = await fetch(`${baseUrl}/shipments/pickup`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      rate_id: params.rateId,
      pickup_option: params.pickupOption || "pickup",
      ...(params.shipmentId ? { shipment_id: params.shipmentId } : {}),
      ...(params.cashToCollect ? { cash_to_collect: params.cashToCollect } : {}),
      purchase_insurance: false,
    }),
  });
  const json = (await res.json()) as {
    status?: boolean;
    message?: string;
    data?: { shipment_id?: string; tracking_number?: string; carrier_tracking_number?: string };
  };
  if (!res.ok || json.status === false) {
    throw new Error(json.message || `TShip arrange pickup failed (HTTP ${res.status})`);
  }

  const shipmentId = json.data?.shipment_id || params.shipmentId || `SH-${Date.now()}`;
  const trackingNumber =
    json.data?.tracking_number || json.data?.carrier_tracking_number || shipmentId;

  return {
    ok: true,
    shipment_id: shipmentId,
    tracking_number: trackingNumber,
    status: "PICKUP_SCHEDULED",
    simulated: false,
    message: json.message || "Courier pickup scheduled via Terminal Africa.",
  };
}

export async function trackShipment(
  settings: BrandSettingsRow | undefined,
  shipmentId: string
): Promise<{
  ok: boolean;
  shipment_id: string;
  status: string;
  events: Array<{ description: string; date: string }>;
  simulated: boolean;
}> {
  const { apiKey, baseUrl } = getTshipCredentials(settings);
  if (!apiKey || shipmentId.startsWith("SH-SIM-")) {
    return {
      ok: true,
      shipment_id: shipmentId,
      status: "PICKUP_SCHEDULED",
      events: [
        { description: "Order confirmed & dispatch label generated", date: new Date().toISOString() },
        { description: "Courier pickup scheduled at Julz Kiddies hub", date: new Date().toISOString() },
      ],
      simulated: true,
    };
  }

  const res = await fetch(
    `${baseUrl}/shipments/track/${encodeURIComponent(shipmentId)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } }
  );
  const json = (await res.json()) as {
    data?: {
      status?: string;
      events?: Array<{ description?: string; created_at?: string }>;
    };
    message?: string;
  };
  if (!res.ok) {
    throw new Error(json.message || `TShip tracking failed (HTTP ${res.status})`);
  }
  return {
    ok: true,
    shipment_id: shipmentId,
    status: json.data?.status || "IN_TRANSIT",
    events: (json.data?.events ?? []).map((e) => ({
      description: e.description || "Status update",
      date: e.created_at || "",
    })),
    simulated: false,
  };
}
