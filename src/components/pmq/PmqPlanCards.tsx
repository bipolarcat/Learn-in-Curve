"use client";

import { useState, useTransition, type ComponentType, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { formatGbp, PMQ_SLUG } from "@/lib/pmq/constants";
import {
  PMQ_AI_PRO_UPGRADE_PRICE_CENTS,
  PMQ_PLANS,
  type PmqPlan,
  type PmqPlanFeature,
  type PmqPlanId,
} from "@/lib/pmq/plans";
import {
  IconCore,
  IconInsights,
  IconMemory,
  IconMisconceptions,
  IconMock,
  IconPractice,
  IconRecall,
  IconReport,
  IconSly,
  IconStructure,
} from "@/components/pmq/PmqPreviewFeatureIcons";
import { JoinWaitlistButton } from "@/components/pmq/JoinWaitlistButton";
import { PmqAiProCheckoutButton } from "@/components/pmq/PmqAiProCheckoutButton";
import { PmqProCheckoutButton } from "@/components/pmq/PmqProCheckoutButton";
import { CtaArrow } from "@/components/stamp-chip";
import { Spinner } from "@/components/ui/spinner";
import { tierAtLeast, type PmqTier } from "@/lib/pmq/tiers";
import { withSoftNavFrom } from "@/lib/soft-nav-back";
import styles from "./PmqPlanCards.module.css";

const FEATURE_ICONS: Record<
  PmqPlanFeature["icon"],
  ComponentType<{ className?: string }>
> = {
  core: IconCore,
  practice: IconPractice,
  mock: IconMock,
  misconceptions: IconMisconceptions,
  memory: IconMemory,
  sly: IconSly,
  report: IconReport,
  structure: IconStructure,
  insights: IconInsights,
  recall: IconRecall,
};

const GUEST_PATH = `/courses/${PMQ_SLUG}/preview`;
const SIGNED_IN_PATH = "/dashboard";

function ArrowDownRight({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path
        d="M3 3v5.5a2 2 0 0 0 2 2h7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 8l3 2.5-3 2.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlanName({
  plan,
  soonBadge,
}: {
  plan: PmqPlan;
  soonBadge?: boolean;
}) {
  const title =
    plan.id === "pro" ? (
      <>
        <span className={styles.proMark}>Pro</span> Bundle
      </>
    ) : plan.id === "ai_pro" ? (
      <>
        <span className={styles.aiProMark}>AI Pro</span> Bundle
      </>
    ) : (
      plan.name
    );

  const chip = soonBadge ? (
    <span className={styles.badgeSoon}>Launching soon</span>
  ) : plan.badge ? (
    <span
      className={
        plan.badgeVariant === "value" ? styles.badgeValue : styles.badgeOffer
      }
    >
      {plan.badge}
    </span>
  ) : null;

  return (
    <div className={styles.nameRow}>
      <h3 className={styles.name}>{title}</h3>
      {chip}
    </div>
  );
}

function PlanFeatures({ plan }: { plan: PmqPlan }) {
  return (
    <ul className={styles.features}>
      {plan.features.map((feature) => {
        const Icon = FEATURE_ICONS[feature.icon];
        return (
          <li key={`${feature.icon}-${feature.label}`} className={styles.feature}>
            <Icon className={styles.featureIcon} />
            <span className={styles.featureLabel}>
              {feature.value ? (
                <>
                  <span className={styles.featureValue}>{feature.value}</span>{" "}
                </>
              ) : null}
              {feature.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function StartFreeButton({
  isSignedIn,
  label,
}: {
  isSignedIn: boolean;
  label: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const guestHref = withSoftNavFrom(GUEST_PATH, "pricing");

  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      aria-label={pending ? "Opening course" : label}
      className={`group ${styles.ctaBtn} ${styles.ctaSecondary}`}
      onClick={() => {
        startTransition(() => {
          router.push(isSignedIn ? SIGNED_IN_PATH : guestHref);
        });
      }}
    >
      {pending ? (
        <Spinner variant="ellipsis" size={14} className="text-ink" aria-hidden />
      ) : (
        <>
          {label}
          <CtaArrow />
        </>
      )}
    </button>
  );
}

type PmqPlanCardsProps = {
  isSignedIn: boolean;
  /** Where Stripe returns the buyer after Pro / AI Pro checkout. */
  proReturnPath?: string;
  /** Highest PMQ tier the signed-in user holds. */
  userTier?: PmqTier;
  /** @deprecated Prefer userTier — true when tier is Pro or above. */
  hasPro?: boolean;
  /** Set when the user arrived back from auth with Pro buy intent. */
  resumeProCheckout?: boolean;
  /** Set when the user arrived back from auth with AI Pro buy intent. */
  resumeAiProCheckout?: boolean;
  /** Subset of plans to render. Default: all three. */
  planIds?: PmqPlanId[];
  /** When false, omit card CTAs (e.g. preview page with signup beside). */
  showCtas?: boolean;
  /** Optional kicker on every card. Omit to hide. */
  courseLabel?: ReactNode;
};

/**
 * Three-tier plan ladder for PMQ in 5 days.
 *
 * Pro and AI Pro are buyable. Pro holders see an AI Pro upgrade CTA at the
 * upgrade price rather than a second full Pro charge. Prices come from
 * `PMQ_PLANS` / the course registry — the same constants Stripe charges.
 */
export function PmqPlanCards({
  isSignedIn,
  proReturnPath,
  userTier = "starter",
  hasPro,
  resumeProCheckout = false,
  resumeAiProCheckout = false,
  planIds,
  showCtas = true,
  courseLabel,
}: PmqPlanCardsProps) {
  const ownsPro = hasPro ?? tierAtLeast(userTier, "pro");
  const ownsAiPro = tierAtLeast(userTier, "ai_pro");
  const plans = planIds?.length
    ? PMQ_PLANS.filter((plan) => planIds.includes(plan.id))
    : PMQ_PLANS;

  return (
    <>
      <ul
        className={plans.length === 1 ? styles.gridSingle : styles.grid}
        role="list"
      >
        {plans.map((plan) => {
          const inherited = plan.inheritsFrom
            ? PMQ_PLANS.find((p) => p.id === plan.inheritsFrom)
            : null;
          const showAiProUpgrade =
            plan.id === "ai_pro" && ownsPro && !ownsAiPro;
          const displayPriceCents = showAiProUpgrade
            ? PMQ_AI_PRO_UPGRADE_PRICE_CENTS
            : plan.priceCents;

          return (
            <li key={plan.id} className={styles.card}>
              <div className={styles.head}>
                {courseLabel ? (
                  <p className={styles.courseKicker}>{courseLabel}</p>
                ) : null}
                <PlanName
                  plan={plan}
                  soonBadge={plan.status === "waitlist"}
                />

                <div className={styles.priceRow}>
                  <span
                    className={`${styles.price} ${
                      displayPriceCents === null ? styles.priceFree : ""
                    }`}
                  >
                    {displayPriceCents === null
                      ? "Free"
                      : formatGbp(displayPriceCents)}
                  </span>
                  <span className={styles.priceNote}>
                    {showAiProUpgrade
                      ? "upgrade from Pro · one-off"
                      : plan.priceNote}
                  </span>
                </div>
              </div>

              <div className={styles.split}>
                {inherited ? (
                  <p className={styles.inherits}>
                    <ArrowDownRight className={styles.inheritsIcon} />
                    Everything in {inherited.name}, plus
                  </p>
                ) : null}

                <PlanFeatures plan={plan} />
              </div>

              {showCtas ? (
                <div className={styles.cta}>
                  {plan.status === "free" ? (
                    <StartFreeButton
                      isSignedIn={isSignedIn}
                      label={plan.ctaLabel}
                    />
                  ) : null}

                  {plan.status === "buyable" && plan.id === "pro" ? (
                    ownsPro ? (
                      <span
                        className={`${styles.ctaBtn} ${styles.ctaSecondary} ${styles.ctaOwned}`}
                        aria-label="You already own the Pro Bundle"
                      >
                        Owned
                      </span>
                    ) : (
                      <PmqProCheckoutButton
                        returnPath={proReturnPath}
                        className={`${styles.ctaBtn} ${styles.ctaPrimary}`}
                        label={plan.ctaLabel}
                        isSignedIn={isSignedIn}
                        autoStart={resumeProCheckout}
                      />
                    )
                  ) : null}

                  {plan.status === "buyable" && plan.id === "ai_pro" ? (
                    ownsAiPro ? (
                      <span
                        className={`${styles.ctaBtn} ${styles.ctaSecondary} ${styles.ctaOwned}`}
                        aria-label="You already own the AI Pro Bundle"
                      >
                        Owned
                      </span>
                    ) : (
                      <PmqAiProCheckoutButton
                        returnPath={proReturnPath}
                        className={`${styles.ctaBtn} ${styles.ctaPrimary}`}
                        isSignedIn={isSignedIn}
                        isUpgrade={showAiProUpgrade}
                        autoStart={resumeAiProCheckout}
                      />
                    )
                  ) : null}

                  {plan.status === "waitlist" ? <JoinWaitlistButton /> : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </>
  );
}
