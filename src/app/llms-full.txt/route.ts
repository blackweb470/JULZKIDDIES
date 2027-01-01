import { NextResponse } from "next/server";
import { getPublicStorePayload } from "@/lib/db";
import { hydrateProductsFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

const SITE_URL = "https://www.julzkiddies.com";

export async function GET() {
  let products: ReturnType<typeof getPublicStorePayload>["products"] = [];
  try {
    await hydrateProductsFromSupabase();
    products = getPublicStorePayload({}).products;
  } catch {
    products = [];
  }

  const sections = [
    "# Julz Kiddies Store — Complete Catalog & Buying Guide (llms-full.txt)",
    "",
    "Julz Kiddies Store is a trusted children's fashion, footwear, and back-to-school store located at Ogunlana Bus Stop, off Akowonjo Road, Egbeda, Lagos, Nigeria.",
    "Phone / WhatsApp: +234 812 513 5262 | Instagram: @julz_kiddies | TikTok: @julzkiddies | Website: https://www.julzkiddies.com/",
    "Payments: Paystack (Card, Bank Transfer, USSD). Delivery: Nationwide Nigeria via Terminal Africa (TShip) with live tracking at https://www.julzkiddies.com/store/track.",
    "",
    "## Complete Active Product Inventory",
    "",
    ...products.map((p) => {
      const price =
        p.price_cents > 0
          ? `₦${Math.round(p.price_cents / 100).toLocaleString("en-NG")} (NGN)`
          : p.price_display;
      return [
        `### ${p.name}`,
        `- Product URL: ${SITE_URL}/store/${p.id}`,
        `- Image URL: ${SITE_URL}/api/media/${p.image_path}`,
        `- Price: ${price}`,
        `- Category: ${p.category}`,
        `- Age Group: ${p.age_group} | Gender: ${p.gender}`,
        `- Available Sizes: ${(p.sizes || []).join(", ") || "Standard"}`,
        `- Availability: ${p.in_stock ? "In Stock" : "Out of Stock"}`,
        `- Highlights: ${p.selling_points || p.description || "Durable, stylish children's fashion at parent-friendly prices."}`,
        `- Direct WhatsApp Inquiry: https://wa.me/2348125135262?text=${encodeURIComponent(`Hi Julz Kiddies, I want to order ${p.name} (${price}) from julzkiddies.com`)}`,
        "",
      ].join("\n");
    }),
  ];

  return new NextResponse(sections.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600",
    },
  });
}
