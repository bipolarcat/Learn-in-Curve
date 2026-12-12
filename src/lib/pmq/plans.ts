import {
  PMQ_AI_PRO_PRICE_CENTS,
  PMQ_AI_PRO_UPGRADE_PRICE_CENTS,
} from "@/lib/courses/registry-data";
import { SLY_UNLOCK_PRICE_CENTS } from "@/lib/tutor/constants";

/**
 * PMQ in 5 days plan ladder - single source of truth for the pricing page.
 *
 * Three tiers. Pro and AI Pro are both buyable; Pro holders upgrade to AI Pro
 * for `PMQ_AI_PRO_UPGRADE_PRICE_CENTS` rather than paying full AI Pro again.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * IMPORTANT - why prices are derived, not written here
 *
 * `priceCents` for Pro is taken from `SLY_UNLOCK_PRICE_CENTS` (registry). AI Pro
 * reads `PMQ_AI_PRO_PRICE_CENTS` from the same registry - the values
 * `createAiTutorCheckout` / `createAiProCheckout` charge. That makes it
 * structurally impossible for the pricing page to advertise one price while
 * Stripe charges another.
 *
 * To move a price: change registry-data → exam_config migration → Stripe Price
 * (if any). Do all three together.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * IMPORTANT - the feature matrix below is MARKETING COPY, not enforcement
 *
 * `tiers.ts` is the enforcement. Sly and the end-of-course report are ai_pro
 * only. Pro does not include them.
 */

/** Re-exported so UI can show the Pro→AI Pro upgrade without a second literal. */
export { PMQ_AI_PRO_UPGRADE_PRICE_CENTS };

export type PmqPlanId = "starter" | "pro" | "ai_pro";

/** `waitlist` renders a "Launching soon" badge + email capture, no checkout. */
export type PmqPlanStatus = "free" | "buyable" | "waitlist";

export type PmqPlanFeature = {
  /** Matches the icon keys in `PmqPreviewFeatureIcons`. */
  icon:
    | "core"
    | "practice"
    | "mock"
    | "misconceptions"
    | "memory"
    | "sly"
    | "report"
    | "structure"
    | "insights"
    | "recall";
  label: string;
  /**
   * Quantity shown next to the label.
   *
   * On paid tiers this is the TOTAL unlocked on that plan (not the increment
   * over Starter). Cards still show “Everything in Starter, plus …”; the
   * figures are what the buyer ends up with, not what is added on top.
   *
   * Verified against the live question bank 2026-07-30:
   *   practice_quiz 240 · sets 2-5 240 each · set 6 240 · set 7 239 · set 8 183
   *   → Starter 240 · Pro 1,200 · AI Pro 1,862 · mock_exam 160 (4 x 40)
   *
   * Typed, not derived - `tests/plan-counts.test.mjs` is the only thing keeping
   * them honest. Advertised figures may sit BELOW the real total (delivering
   * more than promised is fine); they must never sit above it.
   */
  value?: string;
};

export type PmqPlan = {
  id: PmqPlanId;
  name: string;
  status: PmqPlanStatus;
  /** null = free. Pence. */
  priceCents: number | null;
  /** Beside the price, e.g. "forever" / "one-off · No subscription". */
  priceNote: string;
  tagline: string;
  /** Highlighted card - the intended pick. */
  featured: boolean;
  /** Optional chip beside the plan name (e.g. “For Limited Time”). */
  badge?: string;
  /** Chip colour - defaults to offer (olive) when omitted. */
  badgeVariant?: "offer" | "value";
  features: PmqPlanFeature[];
  /** What this tier adds over the one to its left, for the "everything in X, plus" line. */
  inheritsFrom?: PmqPlanId;
  ctaLabel: string;
};

/**
 * Quiz counts are specific numeric claims and must stay provable. If the bank
 * is pruned or LIC-98 lands different splits, change these to match reality
 * *first*. An unprovable count is a misleading commercial practice.
 */
export const PMQ_PLANS: PmqPlan[] = [
  {
    id: "starter",
    name: "Starter",
    status: "free",
    priceCents: null,
    priceNote: "No credit card needed",
    tagline: "Everything you need to start your PMQ revision today.",
    featured: false,
    ctaLabel: "Start free",
    features: [
      {
        icon: "core",
        label:
          "Study material covering all 71 learning outcomes as per PMQ exam handbook",
      },
      {
        icon: "memory",
        label:
          "Key takeaways, definitions glossary, common misconceptions and memory aids",
      },
      { icon: "practice", label: "Practice questions", value: "240" },
      { icon: "mock", label: "Mock exam", value: "1" },
      {
        icon: "structure",
        label:
          "Exam structure and mark weighting, so you revise what actually matters",
      },
    ],
  },
  {
    id: "pro",
    name: "Pro Bundle",
    status: "buyable",
    priceCents: SLY_UNLOCK_PRICE_CENTS,
    priceNote: "one-off · No subscription",
    tagline:
      "More questions, mock exams, recall activities, and Insights for every learning objective.",
    featured: true,
    badge: "Recommended",
    badgeVariant: "value",
    inheritsFrom: "starter",
    ctaLabel: "Get Pro Bundle",
    features: [
      {
        icon: "practice",
        label: "total practice questions",
        value: "1,200",
      },
      { icon: "mock", label: "total mock exams", value: "3" },
      {
        icon: "recall",
        label:
          "recall activities across the course, including Pair Up, Line Up and Group Up",
        value: "60+",
      },
      {
        icon: "insights",
        label:
          "Insights on every learning outcome, for deeper understanding of each topic",
      },
    ],
  },
  {
    id: "ai_pro",
    name: "AI Pro Bundle",
    status: "buyable",
    priceCents: PMQ_AI_PRO_PRICE_CENTS,
    priceNote: "one-off · No subscription",
    tagline:
      "Sly tracks your progress, targets weak areas, and creates a personalised path to exam success.",
    featured: false,
    inheritsFrom: "starter",
    ctaLabel: "Get AI Pro Bundle",
    features: [
      // Totals for the tier (not increments). Real bank is 1,862 questions and
      // 4 papers - "1,860" under-states by 2 on purpose. Only ever move DOWN
      // or to the true figure, never above 1,862.
      {
        icon: "practice",
        label: "total practice questions",
        value: "1,860",
      },
      { icon: "mock", label: "total mock exams", value: "4" },
      {
        icon: "recall",
        label:
          "recall activities across the course, including Pair Up, Line Up and Group Up",
        value: "60+",
      },
      {
        icon: "insights",
        label:
          "Insights on every learning outcome, for deeper understanding of each topic",
      },
      { icon: "sly", label: "Sly, the AI tutor" },
      {
        icon: "report",
        label:
          "Personalised end-of-course report with your weak spots mapped out",
      },
    ],
  },
];

/**
 * Waitlist key sent to `/api/notify` for the AI Pro launch list.
 * Re-exported from the notify registry so there is exactly one definition  - 
 * a typo'd literal here would create a list nothing can email or export.
 */
export { AI_PRO_LIST_KEY as PMQ_AI_PRO_NOTIFY_KEY } from "@/lib/notify/lists";

/**
 * Pricing route + the guest buy-intent handoff. Defined in `./pro-intent` (which
 * imports nothing, so `node --test` can load it without the `@/` alias) and
 * re-exported here so callers still have one import site for plan concerns.
 */
export {
  hasAiProIntent,
  hasProIntent,
  hasSlySoloIntent,
  PMQ_AI_PRO_INTENT_VALUE,
  PMQ_OVERVIEW_HREF,
  PMQ_PREVIEW_HREF,
  PMQ_PRICING_AI_PRO_INTENT_HREF,
  PMQ_PRICING_HREF,
  PMQ_PRICING_PRO_INTENT_HREF,
  PMQ_PRICING_SLY_SOLO_INTENT_HREF,
  PMQ_PRO_INTENT_PARAM,
  PMQ_PRO_INTENT_VALUE,
  PMQ_SLY_SOLO_INTENT_VALUE,
} from "./pro-intent";

export function getPmqPlan(id: PmqPlanId): PmqPlan {
  const plan = PMQ_PLANS.find((p) => p.id === id);
  if (!plan) throw new Error(`Unknown PMQ plan: ${id}`);
  return plan;
}

/**
 * The advertised quantity for one feature of one plan, e.g. Pro's "1,200"
 * practice questions.
 *
 * Exists so copy that repeats these figures OUTSIDE the pricing card - the
 * Stripe checkout description above all - reads them from here instead of
 * retyping them. Same reasoning as `priceCents` being derived: the pricing page
 * and the payment page must be structurally incapable of showing a buyer two
 * different numbers, because a specific figure quoted to a consumer that turns
 * out to be wrong is a misleading action under the CPRs, not a typo.
 *
 * Throws rather than falling back. A missing value means someone edited the
 * feature list without updating the copy that depends on it; a silent default
 * would ship a wrong number to a checkout page, which is the exact failure this
 * function exists to prevent. `tests/plan-counts.test.mjs` keeps that from ever
 * reaching a deploy.
 */
export function planFeatureValue(
  id: PmqPlanId,
  icon: PmqPlanFeature["icon"],
): string {
  const feature = getPmqPlan(id).features.find((f) => f.icon === icon);
  if (!feature?.value) {
    throw new Error(
      `PMQ plan "${id}" has no advertised value for feature "${icon}"`,
    );
  }
  return feature.value;
}
