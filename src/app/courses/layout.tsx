import { SiteHeaderWithAuth } from "@/components/SiteHeaderWithAuth";
import { CoursesSiteFooter } from "@/components/CoursesSiteFooter";
import { V4SiteFooter } from "@/components/v4-site/V4SiteFooter";
import { V4SiteNav } from "@/components/v4-site/V4SiteNav";
import { ConditionalSiteChrome } from "@/components/ConditionalSiteChrome";
import { SkipLink } from "@/components/SkipLink";
import { AnalyticsIdentify } from "@/components/analytics/AnalyticsIdentify";
import { V4FlagProvider } from "@/components/v4/V4FlagContext";
import { V4AnalyticsPerson } from "@/components/v4/V4AnalyticsPerson";
import { getCurrentUser } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { v4PwaMetadata } from "@/lib/v4/pwa-document";

export const generateMetadata = v4PwaMetadata;

export default async function CoursesLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [user, flags] = await Promise.all([
    getCurrentUser(),
    resolveV4Flags(),
  ]);

  return (
    <V4FlagProvider
      value={{
        v4App: flags.v4App,
        v4Mock: flags.v4Mock,
        v4Sly: flags.v4Sly,
        v4Site: flags.v4Site,
      }}
    >
      <div className="flex min-h-screen min-w-0 flex-col text-ink font-body">
        <SkipLink />
        {user ? <AnalyticsIdentify userId={user.id} /> : null}
        <V4AnalyticsPerson />
        <ConditionalSiteChrome
          header={flags.v4Site ? <V4SiteNav signedIn={Boolean(user)} /> : <SiteHeaderWithAuth />}
          footer={flags.v4Site ? <V4SiteFooter signedIn={Boolean(user)} /> : <CoursesSiteFooter />}
        >
          <main id="main-content" className="min-w-0 flex-1">
            {children}
          </main>
        </ConditionalSiteChrome>
      </div>
    </V4FlagProvider>
  );
}
