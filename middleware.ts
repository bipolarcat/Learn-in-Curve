import { type NextRequest, NextResponse } from "next/server";
import {
  headersForPostHogProxy,
  isPostHogProxyPath,
} from "@/lib/analytics/posthog-hosts";
import { updateSession } from "@/lib/supabase/middleware";
import {
  ACTIVE_COURSE_COOKIE,
  ACTIVE_COURSE_COOKIE_MAX_AGE,
  courseSlugFromPathname,
} from "@/lib/v4/active-course";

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

export async function middleware(request: NextRequest) {
  // Rewrites proxy this path to PostHog. Skip the Supabase session lookup
  // and strip cookies so auth tokens are not forwarded.
  if (isPostHogProxyPath(request.nextUrl.pathname)) {
    return NextResponse.next({
      request: { headers: headersForPostHogProxy(request.headers) },
    });
  }

  const legacy = redirectLegacyPfq(request);
  if (legacy) return legacy;
  const response = await updateSession(request);
  // Opening a course page makes that course active (cookie only, LIC-227).
  const pathCourse = courseSlugFromPathname(request.nextUrl.pathname);
  if (pathCourse) {
    response.cookies.set(ACTIVE_COURSE_COOKIE, pathCourse, {
      path: "/",
      maxAge: ACTIVE_COURSE_COOKIE_MAX_AGE,
      sameSite: "lax",
    });
  }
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
