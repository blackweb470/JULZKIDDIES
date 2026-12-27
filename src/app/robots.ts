import type { MetadataRoute } from "next";

const SITE_URL = "https://www.julzkiddies.com";

const DISALLOWED_PATHS = [
  "/admin",
  "/admin/",
  "/login",
  "/settings",
  "/inbox",
  "/orders",
  "/growth",
  "/approvals",
  "/creatives",
  "/campaigns",
  "/content",
  "/moodboard",
  "/products",
  "/intelligence",
  "/store/paystack-callback",
  "/api/auth/",
  "/api/cron/",
];

const ALLOWED_PATHS = [
  "/",
  "/store",
  "/store/",
  "/store/shop",
  "/store/about",
  "/store/baby-shop-lagos",
  "/store/track",
  "/store/account",
  "/llms.txt",
  "/llms-full.txt",
  "/sitemap.xml",
  "/api/store",
  "/api/store/catalog-feed",
  "/api/media/",
];

export default function robots(): MetadataRoute.Robots {
  const aiAndSearchBots = [
    "Googlebot",
    "Googlebot-Image",
    "Bingbot",
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-SearchBot",
    "PerplexityBot",
    "Google-Extended",
    "Applebot-Extended",
    "Meta-ExternalAgent",
    "DuckDuckBot",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: ALLOWED_PATHS,
        disallow: DISALLOWED_PATHS,
      },
      ...aiAndSearchBots.map((bot) => ({
        userAgent: bot,
        allow: ALLOWED_PATHS,
        disallow: DISALLOWED_PATHS,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
