import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPmqTier } from "@/lib/pmq/queries";
import { PMQ_COURSE_ID, PMQ_SLUG } from "@/lib/pmq/constants";
import {
  PMQ_AI_PRO_INTENT_VALUE,
  PMQ_PRICING_HREF,
  PMQ_PRO_INTENT_PARAM,
  PMQ_PRO_INTENT_VALUE,
  PMQ_SLY_SOLO_INTENT_VALUE,
} from "@/lib/pmq/plans";
import { tierAtLeast } from "@/lib/pmq/tiers";
import { PmqPlanCards } from "@/components/pmq/PmqPlanCards";
import { PricingBackLink } from "@/components/pmq/PricingBackLink";
import { V4Plans } from "@/components/v4-site/V4Plans";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { FREE_MOCK_EXAMS } from "@/lib/free-mock/config";

const PMQ_COURSE_HREF = `/courses/${PMQ_SLUG}`;

export const metadata = pageMetadata({
  path: "/courses/pmq-in-5-days/pricing",
  title: buildTitle("Plans & pricing: PMQ in 5 Days"),
  description:
    "Start free with the complete APM PMQ syllabus. Upgrade for more practice, mock exams, recall activities and Insights - or add Sly with AI Pro.",
});

type PmqPricingPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PmqPricingPage({
  searchParams,
}: PmqPricingPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userTier = user
    ? await getPmqTier(supabase, user.id, PMQ_COURSE_ID)
    : "starter";
  const ownsPro = tierAtLeast(userTier, "pro");
  const ownsAiPro = tierAtLeast(userTier, "ai_pro");

  const params = await searchParams;
  const intent = params?.[PMQ_PRO_INTENT_PARAM];
  const intentValue = Array.isArray(intent) ? intent[0] : intent;

  // LIC-206: a direct hit on Pro/AI Pro checkout intent while already entitled
  // must not reopen Stripe - send them back to the course.
  if (user && ownsPro && intentValue === PMQ_PRO_INTENT_VALUE) {
    redirect(PMQ_COURSE_HREF);
  }
  if (user && ownsAiPro && intentValue === PMQ_AI_PRO_INTENT_VALUE) {
    redirect(PMQ_COURSE_HREF);
  }

  // LIC-229: Sly Solo is retired; send legacy links to AI Pro checkout intent.
  if (intentValue === PMQ_SLY_SOLO_INTENT_VALUE) {
    redirect(
      `${PMQ_PRICING_HREF}?${PMQ_PRO_INTENT_PARAM}=${PMQ_AI_PRO_INTENT_VALUE}`,
    );
  }

  // Guests who hit buy are sent to sign-up with this page (carrying ?intent=)
  // as `next`. Coming back signed in and still unentitled means they were
  // mid-purchase - reopen the matching checkout. Never auto-start for someone
  // who already owns that tier (LIC-206).
  const resumeProCheckout =
    !!user &&
    !ownsPro &&
    intentValue === PMQ_PRO_INTENT_VALUE;
  const resumeAiProCheckout =
    !!user &&
    !ownsAiPro &&
    intentValue === PMQ_AI_PRO_INTENT_VALUE;

  const flags = await resolveV4Flags();
  if (flags.v4Site) {
    return (
      <V4Plans
        course="pmq"
        isSignedIn={!!user}
        ownsPro={ownsPro}
        ownsAiPro={ownsAiPro}
        resumeProCheckout={resumeProCheckout}
        resumeAiProCheckout={resumeAiProCheckout}
        mockQuestionCount={FREE_MOCK_EXAMS["apm-pmq"].questionCount}
      />
    );
  }

  return (
    <section className="wrap py-10 sm:py-14">
      <div className="mx-auto max-w-[62rem]">
        <header className="mb-8 max-w-[42rem] sm:mb-10">
          <PricingBackLink
            current={
              <>
                PMQ in <span className="text-orange">5 days</span> Pricing
              </>
            }
          />

          <h1 className="text-left font-display text-[clamp(1.5rem,3.4vw,2.15rem)] font-bold leading-[1.08] tracking-[-0.035em] text-balance text-ink">
            <span className="block text-orange">Start free.</span>
            <span className="block">Upgrade only if you love it.</span>
          </h1>
        </header>

        <PmqPlanCards
          isSignedIn={!!user}
          userTier={userTier}
          proReturnPath={PMQ_PRICING_HREF}
          resumeProCheckout={resumeProCheckout}
          resumeAiProCheckout={resumeAiProCheckout}
        />
        <p className="mt-8 w-full border-t border-ink/10 pt-5 text-[12px] leading-relaxed text-pretty text-ink/55">
          Prices in GBP and include any applicable tax. Question and mock-exam
          counts describe what a plan unlocks across the whole course. Pro
          holders upgrade to AI Pro for the difference shown on the card, not a
          second full Pro charge. Read the{" "}
          <Link
            href="/terms"
            className="underline decoration-ink/25 underline-offset-2 hover:text-ink"
          >
            Terms
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            className="underline decoration-ink/25 underline-offset-2 hover:text-ink"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
