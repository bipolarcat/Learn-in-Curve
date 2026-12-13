import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { createClient } from "@/lib/supabase/server";
import { HomeBrandHero } from "@/components/HomeBrandHero";
import { HomeFaq } from "@/components/HomeFaq";
import { HomeMethodBand } from "@/components/HomeMethodBand";
import { TestingMethod } from "@/components/TestingMethod";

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
 */
const SlyShowcase = dynamic(
  () =>
    import("@/components/SlyShowcase").then((m) => ({
      default: m.SlyShowcase,
    })),
  {
    loading: () => <div className="min-h-[28rem] w-full" aria-hidden />,
  },
);

const LabActivityDemo = dynamic(
  () =>
    import("@/components/lab/LabActivityDemo").then((m) => ({
      default: m.LabActivityDemo,
    })),
  {
    loading: () => (
      <div
        className="mx-auto mt-8 min-h-[22rem] w-full sm:mt-10"
        aria-hidden
      />
    ),
  },
);

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isSignedIn = !!user;

  return (
    <>
      <HomeBrandHero />

      {/* HomeFounderStrip hidden for now (LIC-235): needs more work before it ships again. */}

      <HomeMethodBand>
        <TestingMethod embedded />
        <LabActivityDemo isSignedIn={isSignedIn} embedded />
      </HomeMethodBand>

      <SlyShowcase isSignedIn={isSignedIn} />

      <HomeFaq />
    </>
  );
}
