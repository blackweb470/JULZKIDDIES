"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { JulzColorBar, JulzLogo } from "@/components/JulzLogo";
import { PostPurchaseSurvey } from "@/components/PostPurchaseSurvey";
import {
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  WhatsAppIcon,
} from "@/components/SocialIcons";
import {
  captureStoreAttribution,
  generateEventId,
  initMetaPixel,
  trackStoreEvent,
} from "@/lib/store-tracking";
import type {
  AppUser,
  PublicStorePayload,
  ShippingRateOption,
  StoreOrder,
} from "@/lib/types";

const CART_STORAGE_KEY = "julzkiddies_cart_v1";
const AD_ATTR_KEY = "julzkiddies_ad_id";

export interface CartItem {
  product_id: number;
  product_name: string;
  image_path: string;
  price_display: string;
  price_cents: number;
  size: string;
  quantity: number;
}

interface ConfirmedOrderState {
  order: StoreOrder;
  payment_instructions: string;
  whatsapp_url: string;
  paystack_url?: string | null;
  paystack_simulated?: boolean;
}

interface StoreCartContextValue {
  store: PublicStorePayload | null;
  loading: boolean;
  customer: AppUser | null;
  customerOrders: StoreOrder[];
  refreshCustomer: () => Promise<void>;
  items: CartItem[];
  totalItems: number;
  subtotalCents: number;
  attributedAdId: string | null;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  updateQty: (productId: number, size: string, delta: number) => void;
  removeItem: (productId: number, size: string) => void;
  clearCart: () => void;
  refreshStore: () => Promise<void>;
}

const StoreCartContext = createContext<StoreCartContextValue | null>(null);

export function useStoreCart() {
  const ctx = useContext(StoreCartContext);
  if (!ctx) {
    throw new Error("useStoreCart must be used inside StoreCartProvider");
  }
  return ctx;
}

export function formatStoreMoney(cents: number, currency = "NGN") {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-US", {
      style: "currency",
      currency: currency || "NGN",
      minimumFractionDigits: currency === "NGN" ? 0 : 2,
      maximumFractionDigits: currency === "NGN" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency === "NGN" ? "₦" : "$"}${amount.toLocaleString()}`;
  }
}

type DrawerStep = "BAG" | "CHECKOUT" | "CONFIRMED";

export function StoreCartProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<PublicStorePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<AppUser | null>(null);
  const [customerOrders, setCustomerOrders] = useState<StoreOrder[]>([]);
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [attributedAdId, setAttributedAdId] = useState<string | null>(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [step, setStep] = useState<DrawerStep>("BAG");

  // Checkout state
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerHandle, setCustomerHandle] = useState("");
  const [deliveryState, setDeliveryState] = useState("Lagos");
  const [deliveryCity, setDeliveryCity] = useState("Ikeja");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "PAYSTACK" | "BANK_TRANSFER" | "PAYMENT_LINK" | "CASH_ON_DELIVERY"
  >("PAYSTACK");
  const [notes, setNotes] = useState("");

  // Terminal Africa (TShip) logistics state
  const [states, setStates] = useState<Array<{ name: string; isoCode: string }>>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [rates, setRates] = useState<ShippingRateOption[]>([]);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [ratesMessage, setRatesMessage] = useState<string | null>(null);
  const [selectedRate, setSelectedRate] = useState<ShippingRateOption | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedOrderState | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch("/api/store", { cache: "no-store" });
      if (res.ok) {
        setStore((await res.json()) as PublicStorePayload);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshCustomer = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/customer/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setCustomer(json.authenticated ? (json.user as AppUser) : null);
        setCustomerOrders(Array.isArray(json.orders) ? (json.orders as StoreOrder[]) : []);
        if (json.authenticated && json.user) {
          setCustomerName((prev) => prev || json.user.full_name || "");
          setCustomerEmail((prev) => prev || json.user.email || "");
          setCustomerPhone((prev) => prev || json.user.phone || "");
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshStore();
    void refreshCustomer();
  }, [refreshStore, refreshCustomer]);

  // Capture UTM / fbclid / _fbp / _fbc and initialize Meta Pixel when configured
  useEffect(() => {
    const attrib = captureStoreAttribution();
    if (attrib.ad_id) setAttributedAdId(attrib.ad_id);
  }, []);

  useEffect(() => {
    if (store?.brand?.meta_pixel_id) {
      initMetaPixel(store.brand.meta_pixel_id);
    }
  }, [store?.brand?.meta_pixel_id]);

  // Load Terminal Africa states/cities when drawer opens to checkout
  useEffect(() => {
    if (!isDrawerOpen || step !== "CHECKOUT") return;
    let active = true;
    const loadLocs = async () => {
      try {
        const res = await fetch(
          `/api/store/shipping/locations?country=NG&state=${encodeURIComponent(deliveryState)}`
        );
        if (res.ok && active) {
          const json = await res.json();
          if (Array.isArray(json.states) && json.states.length > 0) {
            setStates(json.states);
          }
          if (Array.isArray(json.cities)) {
            setCities(json.cities);
          }
        }
      } catch {
        // silent fallback
      }
    };
    void loadLocs();
    return () => {
      active = false;
    };
  }, [isDrawerOpen, step, deliveryState]);

  useEffect(() => {
    try {
      const rawCart = window.localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart) as CartItem[];
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get("ad_id") || params.get("utm_ad_id");
      if (fromQuery) {
        window.sessionStorage.setItem(AD_ATTR_KEY, fromQuery);
        setAttributedAdId(fromQuery);
      } else {
        const saved = window.sessionStorage.getItem(AD_ATTR_KEY);
        if (saved) setAttributedAdId(saved);
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items, hydrated]);

  const totalItems = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  const subtotalCents = useMemo(
    () => items.reduce((sum, i) => sum + i.price_cents * i.quantity, 0),
    [items]
  );

  // Fire InitiateCheckout + save abandoned cart snapshot when shopper enters checkout with contact info
  useEffect(() => {
    if (!isDrawerOpen || step !== "CHECKOUT" || items.length === 0) return;
    trackStoreEvent({
      eventName: "InitiateCheckout",
      valueCents: subtotalCents,
      currency: store?.brand?.currency || "NGN",
      contentIds: items.map((i) => String(i.product_id)),
      numItems: items.reduce((s, i) => s + i.quantity, 0),
    });
  }, [isDrawerOpen, step, items, subtotalCents, store?.brand?.currency]);

  useEffect(() => {
    if (!isDrawerOpen || step !== "CHECKOUT" || items.length === 0) return;
    if (!customerPhone.trim() && !customerEmail.trim()) return;
    const timer = setTimeout(() => {
      const attrib = captureStoreAttribution();
      if (!attrib.session_id) return;
      void fetch("/api/store/abandoned-cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: attrib.session_id,
          customer_name: customerName.trim(),
          customer_email: customerEmail.trim(),
          customer_phone: customerPhone.trim(),
          utm_source: attrib.utm_source,
          utm_campaign: attrib.utm_campaign,
          subtotal_cents: subtotalCents,
          items: items.map((i) => ({
            product_id: i.product_id,
            product_name: i.product_name,
            image_path: i.image_path,
            size: i.size,
            quantity: i.quantity,
            unit_price_cents: i.price_cents,
          })),
        }),
      }).catch(() => {});
    }, 900);
    return () => clearTimeout(timer);
  }, [isDrawerOpen, step, customerName, customerEmail, customerPhone, items, subtotalCents]);

  const grandTotalCents = subtotalCents + (selectedRate?.amount_cents ?? 0);

  const openDrawer = useCallback(() => {
    setFormError(null);
    setStep(confirmed && items.length === 0 ? "CONFIRMED" : "BAG");
    setIsDrawerOpen(true);
  }, [confirmed, items.length]);

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  const addItem = useCallback((item: Omit<CartItem, "quantity">, qty = 1) => {
    setConfirmed(null);
    setSelectedRate(null);
    setRates([]);
    setItems((prev) => {
      const idx = prev.findIndex(
        (p) => p.product_id === item.product_id && p.size === item.size
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(50, next[idx].quantity + qty) };
        return next;
      }
      return [...prev, { ...item, quantity: Math.max(1, Math.min(50, qty)) }];
    });
    trackStoreEvent({
      eventName: "AddToCart",
      productId: item.product_id,
      valueCents: item.price_cents * qty,
      currency: store?.brand?.currency || "NGN",
      contentIds: [String(item.product_id)],
      numItems: qty,
    });
    setStep("BAG");
    setIsDrawerOpen(true);
  }, [store?.brand?.currency]);

  const updateQty = useCallback((productId: number, size: string, delta: number) => {
    setSelectedRate(null);
    setRates([]);
    setItems((prev) =>
      prev
        .map((item) =>
          item.product_id === productId && item.size === size
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((productId: number, size: string) => {
    setSelectedRate(null);
    setRates([]);
    setItems((prev) => prev.filter((i) => !(i.product_id === productId && i.size === size)));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setSelectedRate(null);
    setRates([]);
  }, []);

  const handleFetchRates = async () => {
    setFormError(null);
    setRatesMessage(null);
    if (!deliveryAddress.trim() || !deliveryCity.trim() || !deliveryState.trim()) {
      setFormError("Enter your street address, city, and state to fetch delivery rates.");
      return;
    }
    setRatesLoading(true);
    try {
      const res = await fetch("/api/store/shipping/rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName.trim() || "Customer",
          customer_email: customerEmail.trim(),
          customer_phone: customerPhone.trim() || "+2348000000000",
          delivery_address: deliveryAddress.trim(),
          delivery_city: deliveryCity.trim(),
          delivery_state: deliveryState.trim(),
          delivery_country: "NG",
          items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Could not load delivery rates.");
        return;
      }
      const list = (json.rates ?? []) as ShippingRateOption[];
      setRates(list);
      setSelectedRate(list[0] ?? null);
      if (json.message) setRatesMessage(json.message);
    } catch {
      setFormError("Network error while fetching Terminal Africa rates.");
    } finally {
      setRatesLoading(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (items.length === 0) {
      setFormError("Your bag is empty.");
      return;
    }
    const attrib = captureStoreAttribution();
    const orderEventId = generateEventId("purchase");
    setSubmitting(true);
    try {
      const res = await fetch("/api/store/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_email: customerEmail.trim(),
          customer_phone: customerPhone.trim(),
          customer_handle: customerHandle.trim(),
          delivery_address: deliveryAddress.trim(),
          delivery_city: deliveryCity.trim(),
          delivery_state: deliveryState.trim(),
          delivery_country: "NG",
          order_source: "WEBSITE",
          payment_method: paymentMethod,
          shipping_fee_cents: selectedRate?.amount_cents ?? 0,
          carrier_name: selectedRate?.carrier_name ?? "",
          tship_rate_id: selectedRate?.rate_id ?? null,
          tship_parcel_id: selectedRate?.parcel_id ?? null,
          tship_delivery_address_id: selectedRate?.delivery_address_id ?? null,
          ad_id: attributedAdId || attrib.ad_id || null,
          session_id: attrib.session_id,
          utm_source: attrib.utm_source,
          utm_medium: attrib.utm_medium,
          utm_campaign: attrib.utm_campaign,
          utm_content: attrib.utm_content,
          fbclid: attrib.fbclid,
          fbp: attrib.fbp,
          fbc: attrib.fbc,
          event_id: orderEventId,
          notes: notes.trim(),
          items: items.map((i) => ({
            product_id: i.product_id,
            size: i.size,
            quantity: i.quantity,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Could not place order.");
        return;
      }
      let paystackUrl: string | null = null;
      let paystackSimulated = false;
      if (paymentMethod === "PAYSTACK" && json.order?.order_ref) {
        try {
          const initRes = await fetch("/api/store/paystack/initialize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ order_ref: json.order.order_ref }),
          });
          const initJson = await initRes.json();
          if (initRes.ok && initJson.authorization_url) {
            paystackUrl = initJson.authorization_url;
            paystackSimulated = Boolean(initJson.simulated);
          }
        } catch {
          // user can still pay via WhatsApp/bank transfer fallback
        }
      }

      setConfirmed({
        ...(json as ConfirmedOrderState),
        paystack_url: paystackUrl,
        paystack_simulated: paystackSimulated,
      });
      setItems([]);
      setRates([]);
      setSelectedRate(null);
      setNotes("");
      setStep("CONFIRMED");
    } catch {
      setFormError("Network error while placing order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // ignore
    }
  };

  const brand = store?.brand;
  const currency = brand?.currency || "NGN";

  const value = useMemo(
    () => ({
      store,
      loading,
      customer,
      customerOrders,
      refreshCustomer,
      items,
      totalItems,
      subtotalCents,
      attributedAdId,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      addItem,
      updateQty,
      removeItem,
      clearCart,
      refreshStore,
    }),
    [
      store,
      loading,
      customer,
      customerOrders,
      refreshCustomer,
      items,
      totalItems,
      subtotalCents,
      attributedAdId,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      addItem,
      updateQty,
      removeItem,
      clearCart,
      refreshStore,
    ]
  );

  return (
    <StoreCartContext.Provider value={value}>
      {/* Official 7-Color Julz Kiddies Spectrum Ribbon */}
      <JulzColorBar />

      {/* Announcement Strip */}
      <div className="bg-stone-950 text-[#fdfbf6] text-[11px] tracking-[0.08em] uppercase text-center py-2 px-4">
        Children&apos;s Clothes, Shoes &amp; Everyday Essentials · Doorstep Delivery via Terminal Africa
      </div>

      {/* Sticky Editorial Header */}
      <header className="sticky top-0 z-40 bg-[#fdfbf6]/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/store" className="flex items-center gap-2 shrink-0" aria-label="Julz Kiddies Home">
            <JulzLogo size="md" showStore />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-[11px] font-medium tracking-[0.1em] uppercase text-stone-600">
            <Link href="/store" className="hover:text-stone-950 transition-colors">
              Home
            </Link>
            <Link href="/store/shop" className="hover:text-stone-950 transition-colors">
              All Products
            </Link>
            <Link href="/store/shop?new=1" className="hover:text-stone-950 transition-colors">
              New Arrivals
            </Link>
            <Link href="/store/track" className="hover:text-stone-950 transition-colors">
              Track Order
            </Link>
            <Link href="/store/about" className="hover:text-stone-950 transition-colors">
              About
            </Link>
            <Link href="/store/account" className="hover:text-stone-950 transition-colors text-stone-900">
              {customer ? customer.full_name.split(" ")[0] || "Account" : "Sign In"}
            </Link>
          </nav>

          <button
            type="button"
            onClick={openDrawer}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-stone-900 bg-white text-[11px] font-medium tracking-[0.08em] uppercase text-stone-900 hover:bg-stone-900 hover:text-white transition-colors cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Bag ({totalItems})</span>
          </button>
        </div>

        {/* Mobile Sub-nav */}
        <div className="flex md:hidden items-center justify-center gap-4 border-t border-stone-200 py-2 text-[10px] font-medium tracking-[0.08em] uppercase text-stone-600">
          <Link href="/store">Home</Link>
          <Link href="/store/shop">Shop</Link>
          <Link href="/store/track">Track</Link>
          <Link href="/store/about">About</Link>
          <Link href="/store/account">{customer ? "Account" : "Sign In"}</Link>
        </div>
      </header>

      {children}

      {/* Global Luxury Boutique Storefront Footer */}
      <footer className="border-t border-stone-200 bg-[#f6f2ea] text-stone-700 mt-16">
        <JulzColorBar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand & Social Icon Row */}
          <div className="lg:col-span-4 space-y-4">
            <Link href="/store" className="inline-block" aria-label="Julz Kiddies Store">
              <JulzLogo size="lg" showStore />
            </Link>
            <p className="text-xs text-stone-600 leading-relaxed max-w-xs">
              Stylish, durable children&apos;s clothes, shoes, and everyday essentials in Lagos, Nigeria.
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              {brand?.instagram_url && (
                <a
                  href={brand.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  title="Follow on Instagram"
                  className="h-9 w-9 rounded-full border border-stone-300 bg-white flex items-center justify-center text-stone-800 hover:bg-stone-900 hover:text-white hover:border-stone-900 transition-colors"
                >
                  <InstagramIcon className="h-4 w-4" />
                </a>
              )}
              {brand?.tiktok_url && (
                <a
                  href={brand.tiktok_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="TikTok"
                  title="Follow on TikTok"
                  className="h-9 w-9 rounded-full border border-stone-300 bg-white flex items-center justify-center text-stone-800 hover:bg-stone-900 hover:text-white hover:border-stone-900 transition-colors"
                >
                  <TikTokIcon className="h-4 w-4" />
                </a>
              )}
              {brand?.facebook_url && (
                <a
                  href={brand.facebook_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  title="Follow on Facebook"
                  className="h-9 w-9 rounded-full border border-stone-300 bg-white flex items-center justify-center text-stone-800 hover:bg-stone-900 hover:text-white hover:border-stone-900 transition-colors"
                >
                  <FacebookIcon className="h-4 w-4" />
                </a>
              )}
              {brand?.whatsapp_number && (
                <a
                  href={`https://wa.me/${brand.whatsapp_number.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  title="Chat on WhatsApp"
                  className="h-9 w-9 rounded-full border border-stone-900 bg-stone-900 flex items-center justify-center text-white hover:bg-stone-800 transition-colors"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          {/* Shop Column */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
              Shop
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/store/shop" className="hover:text-stone-950 transition-colors">
                  All Products
                </Link>
              </li>
              <li>
                <Link href="/store/shop?new=1" className="hover:text-stone-950 transition-colors">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href="/store/shop?category=Clothes" className="hover:text-stone-950 transition-colors">
                  Clothes &amp; Sets
                </Link>
              </li>
              <li>
                <Link href="/store/shop?category=Shoes" className="hover:text-stone-950 transition-colors">
                  Kids&apos; Shoes
                </Link>
              </li>
              <li>
                <Link href="/store/shop?category=Backpacks" className="hover:text-stone-950 transition-colors">
                  Backpacks
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Care Column */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
              Customer Care
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/store/track" className="hover:text-stone-950 transition-colors">
                  Track Order
                </Link>
              </li>
              <li>
                <Link href="/store/account" className="hover:text-stone-950 transition-colors">
                  My Account
                </Link>
              </li>
              <li>
                <Link href="/store/about" className="hover:text-stone-950 transition-colors">
                  Our Story
                </Link>
              </li>
              <li>
                <Link href="/store/baby-shop-lagos" className="hover:text-stone-950 transition-colors">
                  Baby Shop Lagos
                </Link>
              </li>
            </ul>
          </div>

          {/* Visit & Contact Column */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-500">
              Visit &amp; Contact
            </h3>
            <div className="space-y-1.5 text-xs text-stone-600 leading-relaxed">
              {brand?.store_address && (
                <p className="text-stone-900 font-medium">{brand.store_address}</p>
              )}
              {brand?.store_hours && <p>{brand.store_hours}</p>}
              {brand?.whatsapp_number && (
                <p>
                  Phone / WhatsApp:{" "}
                  <a
                    href={`https://wa.me/${brand.whatsapp_number.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-stone-900 font-medium hover:underline"
                  >
                    {brand.whatsapp_number}
                  </a>
                </p>
              )}
              {brand?.support_email && (
                <p>
                  Email:{" "}
                  <a
                    href={`mailto:${brand.support_email}`}
                    className="text-stone-900 hover:underline"
                  >
                    {brand.support_email}
                  </a>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-stone-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-stone-500">
            <span>
              © {new Date().getFullYear()} {brand?.brand_name || "Julz Kiddies"}. All rights reserved.
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em]">
              Secured by Paystack · Delivered by Terminal Africa
            </span>
          </div>
        </div>
      </footer>

      {/* Slide-over Bag & Terminal Africa Checkout Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close bag"
            onClick={closeDrawer}
            className="fixed inset-0 bg-stone-950/35 cursor-pointer"
          />
          <aside className="relative z-10 w-full max-w-md bg-[#faf8f5] border-l border-stone-200 h-full flex flex-col text-stone-900">
            <div className="px-6 h-16 border-b border-stone-200 bg-white flex items-center justify-between shrink-0">
              <h2 className="text-xs font-semibold tracking-[0.12em] uppercase text-stone-900">
                {step === "BAG"
                  ? `Shopping Bag (${totalItems})`
                  : step === "CHECKOUT"
                    ? "Checkout & Delivery"
                    : "Order Placed"}
              </h2>
              <button
                type="button"
                onClick={closeDrawer}
                className="p-1.5 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {step === "BAG" && (
                <>
                  {items.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
                      <ShoppingBag className="h-8 w-8 text-stone-300" />
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-stone-900">Your bag is empty</p>
                        <p className="text-xs text-stone-500">Explore our newest kids&apos; drops and pick your size.</p>
                      </div>
                      <Link
                        href="/store/shop"
                        onClick={closeDrawer}
                        className="px-5 py-2.5 bg-stone-900 text-white text-xs font-medium tracking-[0.08em] uppercase"
                      >
                        Browse All Products
                      </Link>
                    </div>
                  ) : (
                    <ul className="divide-y divide-stone-200">
                      {items.map((item) => (
                        <li key={`${item.product_id}-${item.size}`} className="py-4 first:pt-0 flex gap-4">
                          <img
                            src={`/api/media/${item.image_path}`}
                            alt={item.product_name}
                            className="w-20 h-24 object-cover bg-white border border-stone-200 shrink-0"
                          />
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <Link
                                  href={`/store/${item.product_id}`}
                                  onClick={closeDrawer}
                                  className="text-sm font-medium text-stone-900 hover:underline truncate"
                                >
                                  {item.product_name}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => removeItem(item.product_id, item.size)}
                                  className="text-stone-400 hover:text-stone-900 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <p className="text-xs text-stone-500 mt-0.5">Size: {item.size}</p>
                            </div>
                            <div className="flex items-center justify-between mt-3">
                              <div className="inline-flex items-center border border-stone-300 bg-white">
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.product_id, item.size, -1)}
                                  className="p-1.5 text-stone-600 hover:text-stone-950 cursor-pointer"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="px-2.5 text-xs font-mono tabular-nums">{item.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.product_id, item.size, 1)}
                                  className="p-1.5 text-stone-600 hover:text-stone-950 cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                              <span className="text-xs font-mono font-medium text-stone-900 tabular-nums">
                                {formatStoreMoney(item.price_cents * item.quantity, currency)}
                              </span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}

              {step === "CHECKOUT" && (
                <form id="julz-checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setStep("BAG")}
                    className="text-xs text-stone-500 hover:text-stone-900 underline underline-offset-4 cursor-pointer"
                  >
                    ← Back to bag
                  </button>

                  {formError && (
                    <div className="border border-stone-900 bg-white px-3 py-2.5 text-xs text-stone-900">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
                        Full Name *
                      </label>
                      <input
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Parent / Recipient Name"
                        className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
                        Phone / WhatsApp *
                      </label>
                      <input
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+234 800 000 0000"
                        className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
                        Email (Optional)
                      </label>
                      <input
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="you@email.com"
                        className="w-full border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                      />
                    </div>
                  </div>

                  {/* Terminal Africa Logistics Selection */}
                  <div className="border border-stone-200 bg-white p-4 space-y-3">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-900">
                      <Truck className="h-3.5 w-3.5" />
                      Delivery Address &amp; Terminal Africa Courier
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] uppercase text-stone-500 mb-1">State *</label>
                        {states.length > 0 ? (
                          <select
                            value={deliveryState}
                            onChange={(e) => {
                              setDeliveryState(e.target.value);
                              setSelectedRate(null);
                              setRates([]);
                            }}
                            className="w-full border border-stone-300 bg-white px-2.5 py-2 text-xs"
                          >
                            {states.map((st) => (
                              <option key={st.isoCode} value={st.name}>
                                {st.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            required
                            value={deliveryState}
                            onChange={(e) => setDeliveryState(e.target.value)}
                            placeholder="Lagos"
                            className="w-full border border-stone-300 bg-white px-2.5 py-2 text-xs"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase text-stone-500 mb-1">City *</label>
                        <input
                          required
                          list="julz-cities"
                          value={deliveryCity}
                          onChange={(e) => {
                            setDeliveryCity(e.target.value);
                            setSelectedRate(null);
                          }}
                          placeholder="Ikeja / Lekki"
                          className="w-full border border-stone-300 bg-white px-2.5 py-2 text-xs"
                        />
                        {cities.length > 0 && (
                          <datalist id="julz-cities">
                            {cities.map((c) => (
                              <option key={c} value={c} />
                            ))}
                          </datalist>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-stone-500 mb-1">Street Address *</label>
                      <textarea
                        required
                        rows={2}
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="House no., street name, landmark"
                        className="w-full border border-stone-300 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={ratesLoading}
                      onClick={() => void handleFetchRates()}
                      className="w-full inline-flex items-center justify-center gap-2 border border-stone-900 bg-stone-50 px-3 py-2 text-[11px] font-medium uppercase tracking-[0.06em] text-stone-900 hover:bg-stone-900 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {ratesLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Truck className="h-3.5 w-3.5" />}
                      {ratesLoading ? "Fetching Courier Rates..." : "Get Terminal Africa Rates"}
                    </button>

                    {ratesMessage && (
                      <p className="text-[10px] text-stone-500">{ratesMessage}</p>
                    )}

                    {rates.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {rates.map((r) => {
                          const active = selectedRate?.rate_id === r.rate_id;
                          return (
                            <button
                              key={r.rate_id}
                              type="button"
                              onClick={() => setSelectedRate(r)}
                              className={`w-full text-left p-3 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                active
                                  ? "border-stone-900 bg-stone-900 text-white"
                                  : "border-stone-200 bg-[#faf8f5] text-stone-900 hover:border-stone-400"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate">{r.carrier_name}</div>
                                <div className={`text-[10px] ${active ? "text-stone-300" : "text-stone-500"}`}>
                                  {r.delivery_eta} {r.simulated ? "· Est." : "· Live"}
                                </div>
                              </div>
                              <div className="text-xs font-mono font-semibold shrink-0">
                                {formatStoreMoney(r.amount_cents, r.currency)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
                        Instagram (Optional)
                      </label>
                      <input
                        value={customerHandle}
                        onChange={(e) => setCustomerHandle(e.target.value)}
                        placeholder="@handle"
                        className="w-full border border-stone-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-stone-600">
                        Payment
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) =>
                          setPaymentMethod(
                            e.target.value as
                              | "PAYSTACK"
                              | "BANK_TRANSFER"
                              | "PAYMENT_LINK"
                              | "CASH_ON_DELIVERY"
                          )
                        }
                        className="w-full border border-stone-300 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value="PAYSTACK">Paystack (Card / Transfer / USSD)</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="PAYMENT_LINK">Payment Link</option>
                        <option value="CASH_ON_DELIVERY">Cash on Delivery</option>
                      </select>
                    </div>
                  </div>

                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional note (gift wrap, sizing question...)"
                    className="w-full border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                </form>
              )}

              {step === "CONFIRMED" && confirmed && (
                <div className="space-y-5">
                  <div className="border border-stone-200 bg-white p-5 space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-stone-600">
                      <Check className="h-3.5 w-3.5 text-stone-900" />
                      Order Reserved · Pending Payment Verification
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xl font-semibold font-mono text-stone-900">
                        {confirmed.order.order_ref}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyRef(confirmed.order.order_ref)}
                        className="inline-flex items-center gap-1 border border-stone-300 px-2.5 py-1 text-[11px] text-stone-700 cursor-pointer"
                      >
                        {copiedRef ? <><Check className="h-3 w-3" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
                      </button>
                    </div>
                    <p className="text-xs text-stone-600">
                      Total due:{" "}
                      <span className="font-mono font-semibold text-stone-900">
                        {formatStoreMoney(confirmed.order.total_cents, currency)}
                      </span>
                    </p>
                    {confirmed.order.carrier_name && (
                      <p className="text-xs text-stone-600">
                        Courier selected:{" "}
                        <span className="font-medium text-stone-900">
                          {confirmed.order.carrier_name}
                        </span>{" "}
                        (pickup automatically scheduled once payment is confirmed).
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-900">
                      Payment Instructions
                    </h3>
                    <div className="border border-stone-200 bg-white p-4 text-xs text-stone-700 whitespace-pre-wrap leading-relaxed">
                      {confirmed.payment_instructions ||
                        "Send your order reference on WhatsApp to receive transfer instructions."}
                    </div>
                  </div>

                  {confirmed.paystack_url && (
                    <a
                      href={confirmed.paystack_url}
                      className="w-full inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-4 py-3.5 text-xs font-semibold tracking-[0.08em] uppercase hover:bg-stone-800"
                    >
                      Pay Now with Paystack {confirmed.paystack_simulated ? "(Test)" : ""} →
                    </a>
                  )}

                  <a
                    href={confirmed.whatsapp_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium tracking-[0.08em] uppercase ${
                      confirmed.paystack_url
                        ? "border border-stone-300 bg-white text-stone-900 hover:border-stone-900"
                        : "bg-stone-900 text-white hover:bg-stone-800"
                    }`}
                  >
                    <MessageCircle className="h-4 w-4" />
                    Confirm Payment on WhatsApp
                  </a>

                  <Link
                    href={`/store/track?q=${encodeURIComponent(confirmed.order.order_ref)}`}
                    onClick={closeDrawer}
                    className="w-full inline-flex items-center justify-center gap-2 border border-stone-900 bg-white text-stone-900 px-4 py-2.5 text-xs font-medium tracking-[0.08em] uppercase hover:bg-stone-100"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    Track Your Order
                  </Link>

                  <PostPurchaseSurvey orderRef={confirmed.order.order_ref} />
                </div>
              )}
            </div>

            {step === "BAG" && items.length > 0 && (
              <div className="border-t border-stone-200 px-6 py-5 space-y-3 bg-white shrink-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-stone-600">Subtotal</span>
                  <span className="font-mono font-semibold text-stone-900">
                    {formatStoreMoney(subtotalCents, currency)}
                  </span>
                </div>
                <p className="text-[11px] text-stone-500">
                  Choose your Terminal Africa courier &amp; rate at checkout.
                </p>
                <button
                  type="button"
                  onClick={() => setStep("CHECKOUT")}
                  className="w-full inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-4 py-3 text-xs font-medium tracking-[0.08em] uppercase hover:bg-stone-800 cursor-pointer"
                >
                  Proceed to Checkout <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {step === "CHECKOUT" && (
              <div className="border-t border-stone-200 px-6 py-5 space-y-2 bg-white shrink-0">
                <div className="flex items-center justify-between text-xs text-stone-600">
                  <span>Items Subtotal</span>
                  <span className="font-mono">{formatStoreMoney(subtotalCents, currency)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-stone-600">
                  <span>Delivery {selectedRate ? `(${selectedRate.carrier_name.split(" ")[0]})` : ""}</span>
                  <span className="font-mono">
                    {selectedRate
                      ? formatStoreMoney(selectedRate.amount_cents, selectedRate.currency)
                      : "Select rate above"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm font-semibold text-stone-900 pt-1 border-t border-stone-200">
                  <span>Total</span>
                  <span className="font-mono">{formatStoreMoney(grandTotalCents, currency)}</span>
                </div>
                <button
                  type="submit"
                  form="julz-checkout-form"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-4 py-3 text-xs font-medium tracking-[0.08em] uppercase hover:bg-stone-800 cursor-pointer disabled:opacity-60 mt-1"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {submitting ? "Placing Order..." : "Place Order"}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </StoreCartContext.Provider>
  );
}
