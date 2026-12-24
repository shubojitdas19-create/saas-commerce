import { NextResponse, type NextRequest } from "next/server";
import {
  SUPER_ADMIN_COOKIE_NAME,
  verifySuperAdminToken,
} from "./lib/super-admin-token";

const PROTECTED_API_PREFIXES = [
  "/api/admin",
  "/api/fix-authors",
  "/api/fix-authors-comma",
];

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "";
  }
  return req.headers.get("x-real-ip")?.trim() || "";
}

function isIpAllowed(req: NextRequest): boolean {
  const allowedRaw = process.env.SUPER_ADMIN_ALLOWED_IPS?.trim();
  if (!allowedRaw) return true;

  const allowedIps = new Set(
    allowedRaw
      .split(",")
      .map((ip) => ip.trim())
      .filter(Boolean)
  );
  if (allowedIps.size === 0) return true;

  const clientIp = getClientIp(req);
  if (!clientIp) return false;

  return allowedIps.has(clientIp);
}

function applySecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  res.headers.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate"
  );
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Optional IP Allowlist check for all super-admin & admin-login routes
  if (!isIpAllowed(req)) {
    return applySecurityHeaders(
      NextResponse.json(
        { error: "Forbidden: IP address is not authorized." },
        { status: 403 }
      )
    );
  }

  const token = req.cookies.get(SUPER_ADMIN_COOKIE_NAME)?.value;
  const session = await verifySuperAdminToken(token);

  // 2. Handle /admin-login
  if (pathname === "/admin-login") {
    if (session) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/", req.url))
      );
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // 3. Handle protected API routes
  const isProtectedApi = PROTECTED_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtectedApi) {
    if (!session) {
      return applySecurityHeaders(
        NextResponse.json(
          { success: false, error: "Unauthorized: Super Admin authentication required." },
          { status: 401 }
        )
      );
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // 4. Handle protected Super Admin UI routes (/, /ai-agent, /fix-authors, etc.)
  if (!session) {
    const loginUrl = new URL("/admin-login", req.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return applySecurityHeaders(NextResponse.redirect(loginUrl));
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    "/",
    "/admin-login",
    "/ai-agent/:path*",
    "/stores/:path*",
    "/tenants/:path*",
    "/billing/:path*",
    "/settings/:path*",
    "/fix-authors/:path*",
    "/fix-authors-comma/:path*",
    "/api/admin/:path*",
    "/api/fix-authors/:path*",
    "/api/fix-authors-comma/:path*",
  ],
};
