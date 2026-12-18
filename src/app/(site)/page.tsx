import type { Metadata } from "next";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://www.learnincurve.com";

export const metadata: Metadata = {
  alternates: { canonical: `${SITE_URL}/` },
  openGraph: { url: `${SITE_URL}/` },
};

/**
 * `PmqLiveLamp` and `QuizDemo` are intentionally left in the repo but unmounted
 * here - replaced 2026-07-31 by `PmqLaunchProof` and `TrialQuiz`.
 * 2026-09-20: standalone `TrialQuiz` moved to `/lab`.
 * 2026-09-21: Method + practice console share `HomeMethodBand` (Wispr-style teal stadium).
 * 2026-09-21: `LabExamPaths` (Pick your exam) removed from live `/` - page ends on Sly.
 * LIC-257: `v4_site` loads `V4HomePage`. The other branch stays today's page.
 * Each branch is a dynamic import so the unused homepage's JS is not on `/`.
 */
export default async function HomePage() {
  const flags = await resolveV4Flags();
  const isSignedIn = flags.userId !== null;

  if (flags.v4Site) {
    const { V4HomePage } = await import("@/components/v4-site/home/V4HomePage");
    let hasSlyAccess = false;
    if (isSignedIn && flags.userId) {
      const { createClient } = await import("@/lib/supabase/server");
      const { getSlyEntitlement } = await import("@/lib/pmq/queries");
      const { canAccessSlyFromFeature } = await import("@/lib/pmq/tiers");
      const { PMQ_COURSE_ID } = await import("@/lib/pmq/constants");
      const supabase = await createClient();
      const entitlement = await getSlyEntitlement(
        supabase,
        flags.userId,
        PMQ_COURSE_ID,
      );
      hasSlyAccess = canAccessSlyFromFeature(entitlement?.feature);
    }
    return (
      <V4HomePage isSignedIn={isSignedIn} hasSlyAccess={hasSlyAccess} />
    );
  }

  const { CurrentHomePage } = await import("@/components/home/CurrentHomePage");
  return <CurrentHomePage isSignedIn={isSignedIn} />;
}
