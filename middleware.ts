import { type NextRequest, NextResponse } from "next/server";
import {
  headersForPostHogProxy,
  isPostHogProxyPath,
} from "@/lib/analytics/posthog-hosts";
import { updateSession } from "@/lib/supabase/middleware";
import {
  applyActiveCourseCookie,
  requestWithPathnameHeader,
} from "@/lib/v4/active-course-middleware";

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
 * Session refresh plus active-course cookie. Exported so tests can run it
 * without hitting Supabase.
 */
export async function applySessionAndActiveCourse(
  request: NextRequest,
  sessionFn: (req: NextRequest) => Promise<NextResponse> = updateSession,
): Promise<NextResponse> {
  const tagged = requestWithPathnameHeader(request);
  const response = await sessionFn(tagged);
  return applyActiveCourseCookie(tagged, response);
}

export async function middleware(request: NextRequest) {
  const start = performance.now();
  // Rewrites proxy this path to PostHog. Skip the Supabase session lookup
  // and strip cookies so auth tokens are not forwarded.
  if (isPostHogProxyPath(request.nextUrl.pathname)) {
    return NextResponse.next({
      request: { headers: headersForPostHogProxy(request.headers) },
    });
  }

  const legacy = redirectLegacyPfq(request);
  if (legacy) return legacy;
  const response = await applySessionAndActiveCourse(request);
  console.info(
    `[v4-timing] middleware.total: ${Math.round(performance.now() - start)}ms`,
  );
  return response;
}

export const config = {
  matcher: [
    "/pfq",
    "/pfq/:path*",
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|offline\\.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
