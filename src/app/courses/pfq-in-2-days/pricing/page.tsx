import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getPfqTier } from "@/lib/pfq/entitlement";
import {
  PFQ_CHECKOUT_ENABLED,
  PFQ_PRICING_HREF,
  PFQ_PRO_INTENT_PARAM,
  PFQ_PRO_INTENT_VALUE,
  formatPfqPriceGbp,
} from "@/lib/pfq/constants";
import { pfqTierAtLeast } from "@/lib/pfq/tiers";
import { PfqPlanCards } from "@/components/pfq/PfqPlanCards";
import { PricingBackLink } from "@/components/pmq/PricingBackLink";
import { V4Plans } from "@/components/v4-site/V4Plans";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";
import { FREE_MOCK_EXAMS } from "@/lib/free-mock/config";

const PFQ_PRICE_LABEL = formatPfqPriceGbp();

export const metadata = pageMetadata({
  path: PFQ_PRICING_HREF,
  title: buildTitle("Plans & pricing: PFQ in 2 Days"),
  description: `Free to start, then Pro Bundle ${PFQ_PRICE_LABEL} for full insights, 565 practice questions, three timed mocks and a coverage map. AI Pro launching soon.`,
});

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PfqPricingPage({ searchParams }: Props) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const tier = await getPfqTier(supabase, user?.id);
  const hasPro = pfqTierAtLeast(tier, "pro");

  const params = await searchParams;
  const resumeCheckout =
    !!user &&
    !hasPro &&
    params?.[PFQ_PRO_INTENT_PARAM] === PFQ_PRO_INTENT_VALUE &&
    PFQ_CHECKOUT_ENABLED;

  const flags = await resolveV4Flags();
  if (flags.v4Site) {
    return (
      <V4Plans
        course="pfq"
        isSignedIn={!!user}
        ownsPro={hasPro}
        ownsAiPro={false}
        resumeProCheckout={resumeCheckout}
        resumeAiProCheckout={false}
        mockQuestionCount={FREE_MOCK_EXAMS["apm-pfq"].questionCount}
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
                PFQ in <span className="text-orange">2 days</span> Pricing
              </>
            }
          />

          <h1 className="text-left font-display text-[clamp(1.5rem,3.4vw,2.15rem)] font-bold leading-[1.08] tracking-[-0.035em] text-balance text-ink">
            <span className="block text-orange">Start free.</span>
            <span className="block">Upgrade only if you love it.</span>
          </h1>
        </header>

        <PfqPlanCards
          isSignedIn={!!user}
          userTier={tier}
          resumeProCheckout={resumeCheckout}
        />

        <p className="mt-8 w-full border-t border-ink/10 pt-5 text-[12px] leading-relaxed text-pretty text-ink/55">
          Prices in GBP and include any applicable tax. Question and mock-exam
          counts describe what a plan unlocks across the whole course. Read the{" "}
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
