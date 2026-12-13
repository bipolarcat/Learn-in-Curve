import { SiteHeaderWithAuth } from "@/components/SiteHeaderWithAuth";
import { CoursesSiteFooter } from "@/components/CoursesSiteFooter";
import { ConditionalSiteChrome } from "@/components/ConditionalSiteChrome";
import { SkipLink } from "@/components/SkipLink";
import { AnalyticsIdentify } from "@/components/analytics/AnalyticsIdentify";
import { V4FlagProvider } from "@/components/v4/V4FlagContext";
import { V4AnalyticsPerson } from "@/components/v4/V4AnalyticsPerson";
import { V4ShellGate } from "@/components/v4/V4ShellGate";
import { createClient } from "@/lib/supabase/server";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { loadV4ShellData } from "@/lib/v4/shell-data";

export default async function CoursesLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const flags = await resolveV4Flags();

  const shell =
    flags.v4App && user ? await loadV4ShellData(supabase, user) : null;

  return (
    <V4FlagProvider value={{ v4App: flags.v4App, v4Mock: flags.v4Mock }}>
      <div className="flex min-h-screen min-w-0 flex-col text-ink font-body">
        <SkipLink />
        {user ? <AnalyticsIdentify userId={user.id} /> : null}
        <V4AnalyticsPerson v4App={flags.v4App} v4Mock={flags.v4Mock} />
        <ConditionalSiteChrome
          header={<SiteHeaderWithAuth />}
          footer={<CoursesSiteFooter />}
        >
          <V4ShellGate
            enabled={Boolean(shell)}
            courses={shell?.courses ?? []}
            activeSlug={shell?.activeSlug ?? null}
            examDate={shell?.examDate ?? null}
          >
            <main id="main-content" className="min-w-0 flex-1">
              {children}
            </main>
          </V4ShellGate>
        </ConditionalSiteChrome>
      </div>
    </V4FlagProvider>
  );
}
