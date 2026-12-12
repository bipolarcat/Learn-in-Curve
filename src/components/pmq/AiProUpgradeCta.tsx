"use client";

import { useState, useTransition, type ReactNode } from "react";
import { createAiProCheckout } from "@/lib/pmq/actions";
import { formatGbp } from "@/lib/pmq/constants";
import {
  PMQ_AI_PRO_UPGRADE_PRICE_CENTS,
  getPmqPlan,
} from "@/lib/pmq/plans";
import { Spinner } from "@/components/ui/spinner";
import { fieldErrorHint } from "@/components/ui/semantic";
import { PurchaseCtaButton } from "@/components/ui/PurchaseCtaButton";
import { trackAiTutorUnlockClicked } from "@/lib/analytics/events";
import { readCheckoutAnalyticsContext } from "@/lib/analytics/checkout-client";
import { cn } from "@/lib/utils";

type AiProUpgradeCtaProps = {
  /** Full AI Pro price (Starter buyers). Upgrade price is derived when `isUpgrade`. */
  priceCents?: number;
  isUpgrade?: boolean;
  loNumber?: number;
  returnPath?: string;
  size?: "default" | "sm";
  buttonLabel?: ReactNode;
  buttonAriaLabel?: string;
  leading?: ReactNode;
  className?: string;
  buttonClassName?: string;
  purchaseMotion?: boolean;
};

/**
 * Compact AI Pro checkout CTA for locked AI Pro surfaces (report, mock 4).
 *
 * Deliberately separate from `AiTutorUpgradeCta`, which still opens Pro
 * checkout — using that on an AI Pro feature is the LIC-206 failure mode.
 */
export function AiProUpgradeCta({
  priceCents,
  isUpgrade = false,
  loNumber = 1,
  returnPath,
  size = "default",
  buttonLabel,
  buttonAriaLabel,
  leading,
  className = "",
  buttonClassName,
  purchaseMotion = false,
}: AiProUpgradeCtaProps) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const chargeCents = isUpgrade
    ? PMQ_AI_PRO_UPGRADE_PRICE_CENTS
    : (priceCents ?? getPmqPlan("ai_pro").priceCents ?? 0);
  const priceLabel = formatGbp(chargeCents);

  const handleUnlock = () => {
    setError("");
    trackAiTutorUnlockClicked({
      location: "ai_pro_upgrade_cta_compact",
      price_cents: chargeCents,
    });
    const analytics = readCheckoutAnalyticsContext();
    startTransition(async () => {
      const result = await createAiProCheckout({
        loNumber,
        returnPath,
        analytics,
      });
      // LIC-206: already AI Pro — no second charge.
      if ("redirectTo" in result && result.redirectTo) {
        window.location.href = result.redirectTo;
        return;
      }
      if ("error" in result && result.error) {
        setError(result.error);
        return;
      }
      if ("url" in result && result.url) {
        window.location.href = result.url;
      }
    });
  };

  const isSm = size === "sm";
  const defaultLabel = isUpgrade
    ? `Upgrade to AI Pro — ${priceLabel}`
    : `Get AI Pro — ${priceLabel}`;
  const accessibleLabel =
    buttonAriaLabel ??
    (typeof buttonLabel === "string" ? buttonLabel : undefined) ??
    defaultLabel;
  const content = pending ? (
    <Spinner variant="bars" size={14} className="text-current" aria-hidden />
  ) : (
    <>
      {leading}
      <span className="inline-flex min-w-0 flex-wrap items-center justify-center gap-x-1">
        {buttonLabel ?? defaultLabel}
      </span>
    </>
  );

  if (purchaseMotion) {
    return (
      <div className={cn("inline-grid max-w-full gap-1.5", className)}>
        <PurchaseCtaButton
          pending={pending}
          aria-busy={pending}
          aria-label={pending ? "Opening checkout" : accessibleLabel}
          onClick={handleUnlock}
          className={buttonClassName}
        >
          {content}
        </PurchaseCtaButton>
        {error ? (
          <p role="alert" className={fieldErrorHint}>
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleUnlock}
        disabled={pending}
        aria-busy={pending}
        aria-label={pending ? "Opening checkout" : accessibleLabel}
        className={
          buttonClassName ??
          (isSm
            ? "btn btn-secondary inline-flex shrink-0 items-center justify-center gap-1.5 !min-h-8 !w-auto !rounded-xl !px-2.5 !py-1 !text-[10px] !font-body !uppercase !tracking-[0.04em]"
            : "btn btn-primary inline-flex w-full items-center justify-center gap-2")
        }
      >
        {content}
      </button>
      {error ? (
        <p role="alert" className={`mt-1.5 ${fieldErrorHint}`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
