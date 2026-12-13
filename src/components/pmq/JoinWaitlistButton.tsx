"use client";

import { useState } from "react";
import { NotifyDialog } from "@/components/NotifyDialog";
import { getPmqPlan, PMQ_AI_PRO_NOTIFY_KEY } from "@/lib/pmq/plans";
import styles from "./PmqPlanCards.module.css";

/**
 * Waitlist capture control (still used for PFQ AI Pro while that rung stays
 * `status: "waitlist"`). PMQ AI Pro is buyable via `PmqAiProCheckoutButton` /
 * `createAiProCheckout` - do not wire this button for PMQ AI Pro commerce.
 */
export function JoinWaitlistButton({
  className,
  notifyKey = PMQ_AI_PRO_NOTIFY_KEY,
  subjectLabel = "AI Pro Bundle",
  courseCopy = "the AI Pro Bundle",
  label,
  showLegalNote = true,
}: {
  className?: string;
  notifyKey?: string;
  subjectLabel?: string;
  courseCopy?: string;
  label?: string;
  showLegalNote?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ctaLabel = label ?? getPmqPlan("ai_pro").ctaLabel;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className ?? `${styles.ctaBtn} ${styles.ctaSecondary}`}
      >
        {ctaLabel}
      </button>

      {open ? (
        <NotifyDialog
          open={open}
          onClose={() => setOpen(false)}
          notifyKey={notifyKey}
          subjectLabel={subjectLabel}
          courseCopy={courseCopy}
          showLegalNote={showLegalNote}
        />
      ) : null}
    </>
  );
}

/** The pricing card's own chrome, for callers that want to match it exactly. */
export const joinWaitlistButtonClass = `${styles.ctaBtn} ${styles.ctaSecondary}`;
