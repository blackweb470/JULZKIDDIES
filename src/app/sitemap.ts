import type { MetadataRoute } from "next";
import { getPublicStorePayload } from "@/lib/db";

export const dynamic = "force-dynamic";

const SITE_URL = "https://julzkiddies.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/store`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/store/shop`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/store/about`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/store/track`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/store/account`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.75,
    },
  ];

  let productEntries: MetadataRoute.Sitemap = [];
  try {
    const products = getPublicStorePayload({}).products;
    productEntries = products.map((p) => ({
      url: `${SITE_URL}/store/${p.id}`,
      lastModified: p.created_at ? new Date(p.created_at) : now,
      changeFrequency: "daily" as const,
      priority: 0.9,
      images: p.image_path ? [`${SITE_URL}/api/media/${p.image_path}`] : undefined,
    }));
  } catch {
    productEntries = [];
  }

  return [...staticPages, ...productEntries];
}
