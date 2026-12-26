import { NextRequest, NextResponse } from "next/server";

const ADMIN_COOKIE_NAME = "julz_admin_session";
const PORTAL_GATE_COOKIE = "julz_portal_gate";
const SESSION_SECRET =
  process.env.AUTH_SESSION_SECRET?.trim() || "julz-kiddies-session-hmac-secret-v10";

const ADMIN_PAGE_PREFIXES = [
  "/admin",
  "/login",
  "/growth",
  "/approvals",
  "/deals",
  "/content",
  "/intelligence",
  "/moodboard",
  "/products",
  "/creatives",
  "/autopilot",
  "/data",
  "/settings",
];

function getSecretPortalSlug(): string {
  return (process.env.ADMIN_SECRET_PATH || "")
    .trim()
    .replace(/^\/+|\/+$/g, "");
}

function isAdminPagePath(pathname: string): boolean {
  return ADMIN_PAGE_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}

function getAllowedOrigins(req: NextRequest): Set<string> {
  const set = new Set<string>();
  set.add(req.nextUrl.origin);
  const envRaw = process.env.ALLOWED_ORIGINS?.trim() || "";
  for (const part of envRaw.split(",")) {
    const clean = part.trim().replace(/\/+$/, "");
    if (clean) set.add(clean);
  }
  return set;
}

function addSecurityHeaders(res: NextResponse, allowedOrigin?: string | null) {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "same-origin");
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Vary", "Origin");
  if (allowedOrigin) {
    res.headers.set("Access-Control-Allow-Origin", allowedOrigin);
    res.headers.set("Access-Control-Allow-Credentials", "true");
    res.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.headers.set("Access-Control-Allow-Headers", "Content-Type");
  }
  return res;
}

function base64UrlToBytes(input: string): Uint8Array {
  const b64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function verifyAdminCookieEdge(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [data, sig] = parts;
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(SESSION_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = base64UrlToBytes(sig);
    const dataBytes = enc.encode(data);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      dataBytes
    );
    if (!valid) return false;
    const payloadJson = new TextDecoder().decode(base64UrlToBytes(data));
    const payload = JSON.parse(payloadJson) as { uid?: number; role?: string; exp?: number };
    return Boolean(payload.uid && payload.role === "admin" && payload.exp && Date.now() <= payload.exp);
  } catch {
    return false;
  }
}

function isPublicApiRoute(method: string, pathname: string): boolean {
  if (pathname.startsWith("/api/auth/admin/")) return true;
  if (pathname.startsWith("/api/auth/customer/")) return true;
  if (pathname.startsWith("/api/auth/verify-email/")) return true;
  if (pathname === "/api/webhooks/meta" || pathname === "/api/webhooks/paystack") return true;
  if (method === "GET" && pathname === "/api/cron/autopilot") return true;
  if (method === "GET" && pathname.startsWith("/api/media/")) return true;
  if (method === "GET" && pathname === "/api/store") return true;
  if (method === "GET" && pathname.startsWith("/api/store/products/")) return true;
  if (method === "GET" && pathname === "/api/store/shipping/locations") return true;
  if (method === "POST" && pathname === "/api/store/shipping/rates") return true;
  if (method === "POST" && pathname === "/api/store/orders") return true;
  if (method === "GET" && pathname === "/api/store/track") return true;
  if (method === "POST" && pathname === "/api/store/paystack/initialize") return true;
  if (method === "GET" && pathname === "/api/store/paystack/verify") return true;
  if (method === "POST" && pathname === "/api/store/events") return true;
  if (method === "POST" && pathname === "/api/store/abandoned-cart") return true;
  if ((method === "GET" || method === "POST") && pathname === "/api/store/reviews") return true;
  if (method === "POST" && pathname === "/api/store/survey") return true;
  if (method === "GET" && pathname === "/api/store/catalog-feed") return true;
  return false;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();
  const secretSlug = getSecretPortalSlug();

  // ── Non-API Page Requests: Secret Admin Portal Gate ─────────────────────
  if (!pathname.startsWith("/api/")) {
    if (!secretSlug) {
      return NextResponse.next();
    }

    // 1. Secret entry URL (e.g. /my-secret-julz-door) -> unlock portal cookie & send to /admin or /login
    if (pathname === `/${secretSlug}` || pathname === `/${secretSlug}/`) {
      const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
      const isAdmin = await verifyAdminCookieEdge(token);
      const targetUrl = req.nextUrl.clone();
      targetUrl.pathname = isAdmin ? "/admin" : "/login";
      const res = NextResponse.redirect(targetUrl);
      res.cookies.set(PORTAL_GATE_COOKIE, secretSlug, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 60 * 20, // 20 minutes to sign in
      });
      return res;
    }

    // 2. Anyone guessing /admin, /login, /products, /settings, etc. without session or portal gate gets 404
    if (isAdminPagePath(pathname)) {
      const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
      const isAdmin = await verifyAdminCookieEdge(token);
      const hasPortalGate = req.cookies.get(PORTAL_GATE_COOKIE)?.value === secretSlug;
      if (!isAdmin && !(pathname === "/login" && hasPortalGate)) {
        const notFoundUrl = req.nextUrl.clone();
        notFoundUrl.pathname = "/_not-found";
        return NextResponse.rewrite(notFoundUrl, { status: 404 });
      }
    }

    return NextResponse.next();
  }

  // ── /api/* Requests ─────────────────────────────────────────────────────
  const origin = req.headers.get("origin")?.replace(/\/+$/, "") || "";

  // Strict CORS / Origin Guard
  const allowedOrigins = getAllowedOrigins(req);
  const originAllowed = !origin || allowedOrigins.has(origin);

  if (origin && !originAllowed) {
    return addSecurityHeaders(
      NextResponse.json(
        { error: "Cross-origin request blocked by CORS policy." },
        { status: 403 }
      )
    );
  }

  if (method === "OPTIONS") {
    return addSecurityHeaders(
      new NextResponse(null, { status: 204 }),
      origin && originAllowed ? origin : null
    );
  }

  // Allow explicitly allowlisted public endpoints & webhooks
  if (isPublicApiRoute(method, pathname)) {
    // If ADMIN_SECRET_PATH is configured, also require the portal gate cookie on /api/auth/admin/login|register
    if (
      secretSlug &&
      (pathname === "/api/auth/admin/login" || pathname === "/api/auth/admin/register")
    ) {
      const hasPortalGate = req.cookies.get(PORTAL_GATE_COOKIE)?.value === secretSlug;
      const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
      const isAdmin = await verifyAdminCookieEdge(token);
      if (!hasPortalGate && !isAdmin) {
        return addSecurityHeaders(
          NextResponse.json({ error: "Not found" }, { status: 404 }),
          origin && originAllowed ? origin : null
        );
      }
    }
    return addSecurityHeaders(NextResponse.next(), origin && originAllowed ? origin : null);
  }

  // Optional cron secret header for scheduled autopilot runner
  const cronSecret = process.env.AUTOPILOT_CRON_SECRET?.trim();
  if (
    method === "POST" &&
    pathname === "/api/autopilot/run" &&
    cronSecret &&
    req.headers.get("x-cron-secret") === cronSecret
  ) {
    return addSecurityHeaders(NextResponse.next(), origin && originAllowed ? origin : null);
  }

  // Strict Admin Session Gate for ALL other /api/* routes
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const isAdmin = await verifyAdminCookieEdge(token);
  if (!isAdmin) {
    return addSecurityHeaders(
      NextResponse.json(
        { error: "Unauthorized — admin sign-in required." },
        { status: 401 }
      ),
      origin && originAllowed ? origin : null
    );
  }

  return addSecurityHeaders(NextResponse.next(), origin && originAllowed ? origin : null);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon|robots.txt|sitemap.xml|llms.txt|llms-full.txt).*)",
  ],
};
