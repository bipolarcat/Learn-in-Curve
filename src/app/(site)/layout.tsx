import { Suspense } from "react";
import { SiteHeaderWithAuth } from "@/components/SiteHeaderWithAuth";
import { ConditionalSiteFooter } from "@/components/ConditionalSiteFooter";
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
  const user = await timed("site.layout.getUser", () => getCurrentUser());
  const flags = await timed("site.layout.flags", () => resolveV4Flags());

  return (
    <V4FlagProvider value={{ v4App: flags.v4App, v4Mock: flags.v4Mock }}>
      <div className="flex min-h-screen flex-col">
        <SkipLink />
        {user ? <AnalyticsIdentify userId={user.id} /> : null}
        <Suspense fallback={null}>
          <OAuthSignedInBeacon />
        </Suspense>
        <ConditionalSiteChrome
          header={<SiteHeaderWithAuth />}
          footer={<ConditionalSiteFooter />}
        >
          <main id="main-content" className="flex-1">
            {children}
          </main>
        </ConditionalSiteChrome>
      </div>
    </V4FlagProvider>
  );
}
