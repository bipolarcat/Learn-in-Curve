"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSlySoloCheckout } from "@/lib/pmq/actions";
import { authHrefWithNext } from "@/lib/auth-next";
import { formatGbp } from "@/lib/pmq/constants";
import {
  PMQ_PRICING_HREF,
  PMQ_PRICING_SLY_SOLO_INTENT_HREF,
} from "@/lib/pmq/plans";
import { Spinner } from "@/components/ui/spinner";
import { fieldErrorHint } from "@/components/ui/semantic";
import { trackAiTutorUnlockClicked } from "@/lib/analytics/events";
import {
  readCheckoutAnalyticsContext,
  trackGuestCheckoutClick,
} from "@/lib/analytics/checkout-client";
import { SLY_SOLO_PRICE_CENTS } from "@/lib/tutor/constants";

type PmqSlySoloCheckoutButtonProps = {
  label?: string;
  className?: string;
  returnPath?: string;
  isSignedIn: boolean;
  autoStart?: boolean;
};

/** Sly Solo checkout button (Sly only, no course bundle unlock). */
export function PmqSlySoloCheckoutButton({
  label,
  className = "",
  returnPath = PMQ_PRICING_HREF,
  isSignedIn,
  autoStart = false,
}: PmqSlySoloCheckoutButtonProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const startedRef = useRef(false);

  const buttonLabel = label ?? `Get Sly Solo — ${formatGbp(SLY_SOLO_PRICE_CENTS)}`;

  const openCheckout = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setError("");
    trackAiTutorUnlockClicked({
      location: "sly_solo_checkout_button",
      price_cents: SLY_SOLO_PRICE_CENTS,
    });
    const analytics = readCheckoutAnalyticsContext();
    startTransition(async () => {
      const result = await createSlySoloCheckout({ returnPath, analytics });
      if ("error" in result && result.error) {
        startedRef.current = false;
        setError(result.error);
        return;
      }
      if ("url" in result && result.url) {
        window.location.href = result.url;
      }
    });
  };

  const handleClick = () => {
    if (!isSignedIn) {
      trackGuestCheckoutClick({
        product: "sly_solo",
        priceCents: SLY_SOLO_PRICE_CENTS,
        course: "pmq",
      });
      router.push(authHrefWithNext("/auth/sign-up", PMQ_PRICING_SLY_SOLO_INTENT_HREF));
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
