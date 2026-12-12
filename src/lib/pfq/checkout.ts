"use server";

import { createClient } from "@/lib/supabase/server";
import {
  PFQ_CHECKOUT_ENABLED,
  PFQ_COURSE_ID,
  PFQ_PRICING_HREF,
  PFQ_PRO_PRICE_CENTS,
} from "@/lib/pfq/constants";
import { pfqPlanFeatureValue } from "@/lib/pfq/plans";
import { COURSE_STATIC } from "@/lib/courses/registry-data";
import { getPfqTier } from "@/lib/pfq/entitlement";
import { pfqTierAtLeast } from "@/lib/pfq/tiers";
import { getSafeNextPath } from "@/lib/auth-next";
import { trackCheckoutStartedServer } from "@/lib/analytics/checkout-track";
import {
  anonDistinctIdForReturn,
  checkoutAnalyticsMetadata,
  checkoutAppOrigin,
  checkoutReturnUrls,
  sanitizeSourcePath,
  type CheckoutAnalyticsContext,
} from "@/lib/analytics/checkout-return";

/**
 * Consumer Contracts Regulations waiver for digital content.
 * Required, unticked until the buyer accepts on Stripe Checkout.
 * Exact wording from the commerce prompt - do not soften.
 *
 * Educational note, not legal advice: solicitor review before flipping
 * PFQ_CHECKOUT_ENABLED to true in production.
 */
const PFQ_DIGITAL_CONTENT_CONSENT: Pick<
  import("stripe").Stripe.Checkout.SessionCreateParams,
  "consent_collection" | "custom_text"
> = {
  consent_collection: {
    terms_of_service: "required",
  },
  custom_text: {
    terms_of_service_acceptance: {
      message:
        "I agree to the Terms of Service and Privacy Policy. I understand my access lasts 12 months from purchase. I want access straight away, and I understand that once access begins I lose my 14-day right to cancel, except where the content is faulty or not as described, which my statutory rights still cover.",
    },
  },
};

export async function createPfqCheckout(input: {
  /** Where Stripe Back / cancel and success return. Defaults to pricing. */
  returnPath?: string;
  analytics?: CheckoutAnalyticsContext;
} = {}): Promise<{ url: string } | { error: string }> {
  if (!PFQ_CHECKOUT_ENABLED) {
    return {
      error:
        "PFQ checkout is not live yet. Stripe test checkout is built but gated until the cancellation-waiver wording is reviewed.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not signed in" };
  }

  // pfqTierAtLeast, not `=== "pro"`: an ai_pro holder is above Pro and must not
  // be sold it again. The old equality check would have taken their money.
  const tier = await getPfqTier(supabase, user.id);
  if (pfqTierAtLeast(tier, "pro")) {
    return { error: "You already have PFQ Pro access." };
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const appUrl = checkoutAppOrigin();

  if (!stripeKey) {
    return { error: "Stripe is not configured" };
  }

  const { data: course } = await supabase
    .from("courses")
    .select("id, name")
    .eq("id", PFQ_COURSE_ID)
    .maybeSingle();

  if (!course) {
    return {
      error:
        "PFQ course is not in the database yet. Apply migration 20260813200000_pfq_course.sql.",
    };
  }

  const Stripe = (await import("stripe")).default;
  const stripe = new Stripe(stripeKey);

  /*
   * Prefer a fixed Stripe Price object over inline price_data.
   *
   * price_data mints an ad-hoc product on every session, which makes Stripe
   * reporting useless (no single product to group by) and means the charged
   * amount is whatever the deploy happened to have compiled in. A Price id is
   * an object both sides agree on, and changing the price becomes a deliberate
   * act in Stripe rather than a side effect of a merge.
   *
   * In test mode, fallback price_data keeps local/dev checkout usable if no
   * test Price id is set. In live mode, missing fixed Price id fails closed.
   * Amount still comes from the registry either way, so the page and the
   * charge cannot disagree: advertising one price and taking another is a
   * misleading price indication under the CPRs, not just a bug.
   */
  /*
   * Registry holds the live Price id. Local/dev uses sk_test_, which cannot
   * charge a live Price - prefer STRIPE_PFQ_PRO_PRICE_ID_TEST, else price_data.
   */
  const configuredPriceId = COURSE_STATIC["pfq-in-2-days"].stripePriceId;
  const isTestStripeKey = stripeKey.startsWith("sk_test_");
  const stripePriceId = isTestStripeKey
    ? process.env.STRIPE_PFQ_PRO_PRICE_ID_TEST || null
    : configuredPriceId;
  if (!isTestStripeKey && !stripePriceId) {
    return { error: "PFQ Pro live Stripe Price ID is not configured." };
  }
  const priceLineItem: import("stripe").Stripe.Checkout.SessionCreateParams.LineItem =
    stripePriceId
      ? { price: stripePriceId, quantity: 1 }
      : {
          price_data: {
            currency: "gbp",
            unit_amount: PFQ_PRO_PRICE_CENTS,
            product_data: {
              name: "PFQ in 2 days - Pro Bundle",
              // Figures are read from PFQ_PLANS, never typed: this string sits
              // beside the price on Stripe Checkout, so a number that drifts
              // from the pricing card shows the buyer two different claims at
              // the moment of payment. "50+ insights" is deliberately below the
              // real total (59 learning outcomes in PFQ_EXPECTED_OUTCOMES)  - 
              // under-claiming is fine, over-claiming is a misleading action.
              // No price literal here: Stripe renders unit_amount itself.
              description: `Unlock the complete PFQ revision experience with ${pfqPlanFeatureValue("pro", "practice")} total practice questions, ${pfqPlanFeatureValue("pro", "mock")} timed mock exams and 50+ insights. One-off payment, 12 months' access. No subscription.`,
            },
          },
          quantity: 1,
        };

  const returnPath = getSafeNextPath(input.returnPath, PFQ_PRICING_HREF);
  const checkoutRef = crypto.randomUUID();
  const anonDistinctId = anonDistinctIdForReturn({
    userId: user.id,
    analytics: input.analytics,
  });
  const { success_url, cancel_url } = checkoutReturnUrls({
    origin: appUrl,
    returnPath,
    course: "pfq",
    product: "pro",
    checkoutRef,
    anonDistinctId,
    successFlags: { pfq_unlocked: "1" },
  });

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: user.email ?? undefined,
    line_items: [priceLineItem],
    metadata: {
      user_id: user.id,
      course_id: PFQ_COURSE_ID,
      feature: "pro",
      product: "pfq",
      ...checkoutAnalyticsMetadata({
        checkoutRef,
        userId: user.id,
        analytics: input.analytics,
      }),
    },
    ...PFQ_DIGITAL_CONTENT_CONSENT,
    success_url,
    cancel_url,
  });

  try {
    await trackCheckoutStartedServer({
      userId: user.id,
      stripeSessionId: session.id,
      checkoutRef,
      product: "pro",
      course: "pfq",
      priceCents: PFQ_PRO_PRICE_CENTS,
      sourcePath:
        sanitizeSourcePath(input.analytics?.sourcePath) ??
        sanitizeSourcePath(returnPath),
      analytics: input.analytics,
    });
  } catch (err) {
    console.error("PostHog checkout_started failed", err);
  }

  if (!session.url) {
    return { error: "Stripe did not return a checkout URL." };
  }

  return { url: session.url };
}
