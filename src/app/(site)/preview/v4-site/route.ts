import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { getSiteOrigin } from "@/lib/site-origin";
import {
  V4_SITE_COOKIE,
  resolveV4SitePreview,
  v4SitePreviewCookie,
} from "@/lib/v4/flags";

/**
 * Sets or clears the `v4_site` preview cookie.
 * Only a signed-in user in V4_APP_USER_IDS may call it, so they can
 * look at the public site signed out afterwards.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  const decision = resolveV4SitePreview(user, request.nextUrl.searchParams.get("on"));

  if (!decision.ok) {
    const message = decision.status === 400 ? "Use on=1 or on=0." : "Not available.";
    return new NextResponse(message, {
      status: decision.status,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const response = NextResponse.redirect(new URL("/", getSiteOrigin(request)));
  const cookie = v4SitePreviewCookie(decision.on);
  response.cookies.set(V4_SITE_COOKIE, cookie.value, cookie.options);
  return response;
}
