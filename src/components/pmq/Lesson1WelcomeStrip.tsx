"use client";

import { productActionPrimary } from "@/components/ui/semantic";

/**
 * Shown once after email confirm lands a new user on Lesson 1 (`?welcome=1`).
 */
export function Lesson1WelcomeStrip() {
  return (
    <div className="wrap relative z-[1] pt-3 sm:pt-4">
      <div className="mx-auto max-w-wrap overflow-hidden rounded-xl border border-teal/25 bg-[color-mix(in_srgb,var(--teal)_10%,rgb(var(--paper-rgb)))] px-4 py-3.5 sm:px-5">
        <p className="text-[12px] font-medium tracking-tight text-teal">
          You&apos;re in
        </p>
        <h2 className="mt-1 font-display text-[1.05rem] font-bold tracking-[-0.02em] text-ink">
          Start Lesson 1 (about 5 min)
        </h2>
        <p className="mt-1 max-w-[40ch] text-[13px] leading-snug text-ink/65">
          Life cycles, principles and the shape of the PMQ. Scroll to begin, or
          jump into Orient below.
        </p>
        <button
          type="button"
          className={`${productActionPrimary} mt-3 w-full sm:w-auto`}
          onClick={() => {
            document
              .getElementById("main-content")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          Start Lesson 1
        </button>
      </div>
    </div>
  );
}
