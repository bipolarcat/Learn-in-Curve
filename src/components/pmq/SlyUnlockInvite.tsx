"use client";

import Image from "next/image";
import { AI_TUTOR_LAUNCHED, formatGbp } from "@/lib/pmq/constants";
import { PmqAiProCheckoutButton } from "@/components/pmq/PmqAiProCheckoutButton";
import { getPmqPlan } from "@/lib/pmq/plans";

type SlyUnlockInviteProps = {
  priceCents: number;
  loNumber?: number;
  returnPath?: string;
  urgency?: "soft" | "cap";
  variant?: "full" | "compact";
  messagesRemaining?: number | null;
  className?: string;
};

/**
 * Unlock Sly via AI Pro only (LIC-229). Sly Solo checkout is retired.
 */
export function SlyUnlockInvite({
  returnPath,
  urgency = "soft",
  variant = "full",
  messagesRemaining = null,
  className = "",
}: SlyUnlockInviteProps) {
  if (!AI_TUTOR_LAUNCHED) return null;

  const aiProCents = getPmqPlan("ai_pro").priceCents ?? 0;
  const aiProLabel = formatGbp(aiProCents);

  if (variant === "compact") {
    const softCopy =
      messagesRemaining != null
        ? `${messagesRemaining} free message${messagesRemaining === 1 ? "" : "s"} left`
        : "Try Sly free";

    return (
      <div
        className={`border-b border-ink/25 bg-sand px-3 py-1.5 ${className}`}
      >
        <div className="flex items-center gap-2.5">
          <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-ink/80">
            {urgency === "cap"
              ? "Free messages used - unlock with AI Pro."
              : softCopy}
          </p>
          <PmqAiProCheckoutButton
            isSignedIn
            returnPath={returnPath}
            className="btn btn-primary shrink-0 !min-h-11 !rounded-xl !px-2.5 !py-1 !text-[10px] !uppercase !tracking-[0.06em]"
            label="AI Pro"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`sly-unlock-invite relative overflow-hidden rounded-2xl border-[2.5px] border-ink bg-cream shadow-stickerMd motion-safe:animate-[sly-invite-in_0.55s_var(--ease-out-quint)_both] ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1 overflow-hidden"
        aria-hidden
      >
        <span className="sly-unlock-shimmer block h-full w-1/2 bg-gradient-to-r from-transparent via-gold to-transparent" />
      </div>

      <div className="relative grid gap-4 p-5">
        <div className="flex items-start gap-3">
          <span
            className="relative inline-flex h-14 w-14 shrink-0 overflow-hidden rounded-full border-[2.5px] border-ink bg-sand shadow-[3px_3px_0_var(--shadow-ink)]"
            aria-hidden
          >
            <Image
              src="/mascot/fox-face.svg"
              alt=""
              width={56}
              height={56}
              className="h-full w-full object-cover object-top"
            />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="font-body text-[10px] font-bold uppercase tracking-[0.12em] text-teal">
              {urgency === "cap" ? "Free messages used" : "Sly's waiting"}
            </p>
            <h3 className="mt-1 font-display text-xl font-bold leading-tight tracking-[-0.02em] text-balance text-ink">
              {urgency === "cap"
                ? "Keep the conversation going"
                : "A tutor who already knows your weak spots"}
            </h3>
          </div>
        </div>

        <p className="text-[14px] leading-relaxed text-pretty text-ink/80">
          {urgency === "cap"
            ? "Upgrade to AI Pro for Sly plus paid course bundles and mocks."
            : "He stays on this exam, reads your quiz mistakes, and explains the bit that actually tripped you up. AI Pro unlocks Sly and paid PMQ features."}
        </p>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-dashed border-ink/25 pt-4">
          <div>
            <p className="font-body text-[10px] font-bold uppercase tracking-[0.1em] text-ink/45">
              AI Pro Bundle
            </p>
            <p className="font-display text-3xl font-bold leading-none tracking-[-0.03em] text-ink">
              {aiProLabel}
            </p>
          </div>
          <PmqAiProCheckoutButton
            isSignedIn
            returnPath={returnPath}
            className="btn btn-primary !min-h-12 !rounded-xl !px-5 !py-2.5 !text-[12px] !uppercase !tracking-[0.08em] motion-safe:animate-[sly-cta-breathe_2.8s_ease-in-out_infinite]"
            label={`Get AI Pro Bundle - ${aiProLabel}`}
          />
        </div>
      </div>
    </div>
  );
}