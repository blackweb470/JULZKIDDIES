import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getPublicStorePayload } from "@/lib/db";
import { hydrateProductsFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";

const DEFAULT_SITE_URL = "https://www.julzkiddies.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let siteUrl = DEFAULT_SITE_URL;
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host && host.includes("julzkiddies.com")) {
      siteUrl = `https://${host}`;
    }
  } catch {
    siteUrl = DEFAULT_SITE_URL;
  }

  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/store`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${siteUrl}/store/shop`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${siteUrl}/store/about`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${siteUrl}/store/baby-shop-lagos`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/store/track`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/store/account`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.75,
    },
  ];

  let productEntries: MetadataRoute.Sitemap = [];
  try {
    await hydrateProductsFromSupabase();
    const products = getPublicStorePayload({}).products;
    productEntries = products.map((p) => ({
      url: `${siteUrl}/store/${p.id}`,
      lastModified: p.created_at ? new Date(p.created_at) : now,
      changeFrequency: "daily" as const,
      priority: 0.9,
      images: p.image_path ? [`${siteUrl}/api/media/${p.image_path}`] : undefined,
    }));
  } catch {
    productEntries = [];
  }

  return [...staticPages, ...productEntries];
}
