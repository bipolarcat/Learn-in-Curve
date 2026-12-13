import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { LIC_AUTH_USER_HEADER } from "@/lib/supabase/auth-header";

/**
 * One Supabase server client per request. `cache()` is request-scoped.
 */
export const createClient = cache(async () => {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component - safe to ignore.
          }
        },
      },
    },
  );
});

/**
 * One Auth resolution per request. When middleware already validated the
 * session (LIC_AUTH_USER_HEADER), use the local JWT via getSession() and skip
 * a second Auth network round trip (LIC-232).
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const start = performance.now();
  const headerList = await headers();
  const middlewareUserId = headerList.get(LIC_AUTH_USER_HEADER);
  const supabase = await createClient();

  if (middlewareUserId) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user?.id === middlewareUserId) {
      console.info(
        `[v4-timing] getCurrentUser.session: ${Math.round(performance.now() - start)}ms`,
      );
      return session.user;
    }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  console.info(
    `[v4-timing] getCurrentUser.network: ${Math.round(performance.now() - start)}ms`,
  );
  return user;
});
