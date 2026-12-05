import { type NextRequest, NextResponse } from "next/server";
import {
  headersForPostHogProxy,
  isPostHogProxyPath,
} from "@/lib/analytics/posthog-hosts";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Permanent redirects for the old PFQ subtree → `/courses/pfq-in-2-days/*`.
 * Must ship in the same deploy as the route move. next.config.ts also lists
 * these redirects as a belt-and-braces layer.
 */
function redirectLegacyPfq(request: NextRequest): NextResponse | null {
  const { pathname, search } = request.nextUrl;
  if (pathname !== "/pfq" && !pathname.startsWith("/pfq/")) {
    return null;
  }
  const suffix = pathname === "/pfq" ? "" : pathname.slice("/pfq".length);
  const url = request.nextUrl.clone();
  url.pathname = `/courses/pfq-in-2-days${suffix}`;
  url.search = search;
  return NextResponse.redirect(url, 301);
}

/**
 * The Modern PM short link: /modernpm → LinkedIn group. 301, any letter
 * case, optional trailing slash, query string (UTM tags) passed through.
 * Apex learnincurve.com forwards to www with the path kept (redirect.pizza),
 * so this one rule covers both hosts.
 */
const MODERN_PM_GROUP_URL = "https://www.linkedin.com/groups/42842570/";

function redirectModernPm(request: NextRequest): NextResponse | null {
  if (!/^\/modernpm\/?$/i.test(request.nextUrl.pathname)) return null;
  return NextResponse.redirect(
    `${MODERN_PM_GROUP_URL}${request.nextUrl.search}`,
    301,
  );
}

export async function middleware(request: NextRequest) {
  // Rewrites proxy this path to PostHog. Skip the Supabase session lookup
  // and strip cookies so auth tokens are not forwarded.
  if (isPostHogProxyPath(request.nextUrl.pathname)) {
    return NextResponse.next({
      request: { headers: headersForPostHogProxy(request.headers) },
    });
  }

  const modernPm = redirectModernPm(request);
  if (modernPm) return modernPm;

  const legacy = redirectLegacyPfq(request);
  if (legacy) return legacy;
  const response = await updateSession(request);
  // Dev + phone LAN: stop Safari keeping stale HTML after edits.
  if (process.env.NODE_ENV === "development") {
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, max-age=0",
    );
    response.headers.set("Pragma", "no-cache");
  }
  return response;
}

export const config = {
  matcher: [
    "/pfq",
    "/pfq/:path*",
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
