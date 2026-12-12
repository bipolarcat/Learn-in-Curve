"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createAiProCheckout } from "@/lib/pmq/actions";
import { authHrefWithNext } from "@/lib/auth-next";
import { formatGbp } from "@/lib/pmq/constants";
import {
  PMQ_AI_PRO_UPGRADE_PRICE_CENTS,
  PMQ_PRICING_AI_PRO_INTENT_HREF,
  PMQ_PRICING_HREF,
  getPmqPlan,
} from "@/lib/pmq/plans";
import { Spinner } from "@/components/ui/spinner";
import { fieldErrorHint } from "@/components/ui/semantic";
import { trackAiTutorUnlockClicked } from "@/lib/analytics/events";
import {
  readCheckoutAnalyticsContext,
  trackGuestCheckoutClick,
} from "@/lib/analytics/checkout-client";

type PmqAiProCheckoutButtonProps = {
  label?: string;
  className?: string;
  /** Where Stripe returns the buyer; defaults to the pricing page itself. */
  returnPath?: string;
  /** Guests are sent to sign-up first - checkout has no user to grant to. */
  isSignedIn: boolean;
  /** True when the buyer already holds Pro and should pay the upgrade price. */
  isUpgrade?: boolean;
  /** Set by the pricing page when the user has just returned with buy intent. */
  autoStart?: boolean;
};

/**
 * AI Pro Bundle checkout button.
 *
 * Parallel to `PmqProCheckoutButton`, but charges `ai_pro` (full or Pro→AI Pro
 * upgrade) and never opens Pro checkout. Guests go through sign-up with
 * `?intent=ai_pro` so pricing can resume checkout after auth.
 */
export function PmqAiProCheckoutButton({
  label,
  className = "",
  returnPath = PMQ_PRICING_HREF,
  isSignedIn,
  isUpgrade = false,
  autoStart = false,
}: PmqAiProCheckoutButtonProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const startedRef = useRef(false);

  const priceCents = isUpgrade
    ? PMQ_AI_PRO_UPGRADE_PRICE_CENTS
    : (getPmqPlan("ai_pro").priceCents ?? 0);
  const defaultLabel = isUpgrade
    ? `Upgrade to AI Pro - ${formatGbp(priceCents)}`
    : getPmqPlan("ai_pro").ctaLabel;
  const buttonLabel = label ?? defaultLabel;

  const openCheckout = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setError("");
    trackAiTutorUnlockClicked({
      location: isUpgrade ? "ai_pro_upgrade_button" : "ai_pro_checkout_button",
      price_cents: priceCents,
    });
    const analytics = readCheckoutAnalyticsContext();
    startTransition(async () => {
      const result = await createAiProCheckout({ returnPath, analytics });
      if ("redirectTo" in result && result.redirectTo) {
        window.location.href = result.redirectTo;
        return;
      }
      if ("error" in result && result.error) {
        startedRef.current = false;
        setError(result.error);
        return;
      }
      if ("url" in result && result.url) {
        window.location.href = result.url;
        return;
      }
      startedRef.current = false;
    });
  };

  const handleClick = () => {
    if (!isSignedIn) {
      trackGuestCheckoutClick({
        product: "ai_pro",
        priceCents,
        course: "pmq",
      });
      router.push(
        authHrefWithNext("/auth/sign-up", PMQ_PRICING_AI_PRO_INTENT_HREF),
      );
      return;
    }
    openCheckout();
  };

  useEffect(() => {
    if (autoStart && isSignedIn) openCheckout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, isSignedIn]);

  const busy = pending || (autoStart && isSignedIn && !error);

  return (
    <div className="grid w-full gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        aria-busy={busy}
        aria-label={busy ? "Opening checkout" : buttonLabel}
        className={`${className} disabled:opacity-90`}
      >
        {busy ? (
          <Spinner
            variant="ellipsis"
            size={14}
            className="text-current"
            aria-hidden
          />
        ) : (
          buttonLabel
        )}
      </button>
      {error ? (
        <p role="alert" className={fieldErrorHint}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
