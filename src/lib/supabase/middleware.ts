import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeNextPath } from "@/lib/auth-next";
import { getSiteOrigin } from "@/lib/site-origin";
import { LIC_AUTH_USER_HEADER } from "@/lib/supabase/auth-header";

function logSessionMs(start: number) {
  console.info(
    `[v4-timing] middleware.session: ${Math.round(performance.now() - start)}ms`,
  );
}

export async function updateSession(request: NextRequest) {
  const start = performance.now();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(LIC_AUTH_USER_HEADER);

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options?: Record<string, unknown>;
          }[],
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          // New response: any cookies set on the previous object are dropped.
          // Callers (LIC-227) must set extra cookies after updateSession returns.
          supabaseResponse = NextResponse.next({
            request: { headers: requestHeaders },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    requestHeaders.set(LIC_AUTH_USER_HEADER, user.id);
    const cookies = supabaseResponse.cookies.getAll();
    supabaseResponse = NextResponse.next({
      request: { headers: requestHeaders },
    });
    for (const cookie of cookies) {
      supabaseResponse.cookies.set(cookie);
    }
  }

  if (!user && request.nextUrl.pathname.startsWith("/dashboard")) {
    logSessionMs(start);
    const url = new URL("/auth/sign-in", getSiteOrigin(request));
    const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    url.searchParams.set("next", getSafeNextPath(requestedPath));
    return NextResponse.redirect(url);
  }

  if (
    user &&
    (request.nextUrl.pathname.startsWith("/auth/sign-in") ||
      request.nextUrl.pathname.startsWith("/auth/sign-up"))
  ) {
    logSessionMs(start);
    const nextPath = getSafeNextPath(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(nextPath, getSiteOrigin(request)));
  }

  logSessionMs(start);
  return supabaseResponse;
}
