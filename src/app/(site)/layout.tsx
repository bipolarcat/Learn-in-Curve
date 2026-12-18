import { Suspense } from "react";
import { SiteHeaderWithAuth } from "@/components/SiteHeaderWithAuth";
import { ConditionalSiteFooter } from "@/components/ConditionalSiteFooter";
import { V4SiteFooter } from "@/components/v4-site/V4SiteFooter";
import { V4SiteNav } from "@/components/v4-site/V4SiteNav";
import { ConditionalSiteChrome } from "@/components/ConditionalSiteChrome";
import { SkipLink } from "@/components/SkipLink";
import { AnalyticsIdentify } from "@/components/analytics/AnalyticsIdentify";
import { OAuthSignedInBeacon } from "@/components/analytics/OAuthSignedInBeacon";
import { V4FlagProvider } from "@/components/v4/V4FlagContext";
import { getCurrentUser } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { timed } from "@/lib/v4/server-timing";

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const layoutStart = performance.now();
  const [user, flags] = await Promise.all([
    timed("site.layout.getUser", () => getCurrentUser()),
    timed("site.layout.flags", () => resolveV4Flags()),
  ]);
  console.info(
    `[v4-timing] site.layout.parallel: ${Math.round(performance.now() - layoutStart)}ms`,
  );

  return (
    <V4FlagProvider
      value={{
        v4App: flags.v4App,
        v4Mock: flags.v4Mock,
        v4Sly: flags.v4Sly,
        v4Site: flags.v4Site,
      }}
    >
      <div className="flex min-h-screen flex-col">
        <SkipLink />
        {user ? <AnalyticsIdentify userId={user.id} /> : null}
        <Suspense fallback={null}>
          <OAuthSignedInBeacon />
        </Suspense>
        <ConditionalSiteChrome
          header={flags.v4Site ? <V4SiteNav signedIn={Boolean(user)} /> : <SiteHeaderWithAuth />}
          footer={flags.v4Site ? <V4SiteFooter signedIn={Boolean(user)} /> : <ConditionalSiteFooter />}
        >
          <main id="main-content" className="flex-1">
            {children}
          </main>
        </ConditionalSiteChrome>
      </div>
    </V4FlagProvider>
  );
}
