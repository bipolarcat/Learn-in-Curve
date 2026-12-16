"use client";

import Link from "next/link";
import { useState } from "react";
import { usePwaInstall } from "@/components/v4/pwa/PwaInstallProvider";
import {
  ANDROID_ADD_STEPS,
  IPHONE_ADD_STEPS,
  shouldShowHomePrompt,
} from "@/lib/v4/pwa";
import { v4BtnPrimary, v4BtnSecondary, v4Card, v4Muted } from "@/lib/v4/ui";

export function PwaPlatformSteps({
  platform,
}: {
  platform: "ios" | "android";
}) {
  const steps = platform === "ios" ? IPHONE_ADD_STEPS : ANDROID_ADD_STEPS;
  return (
    <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-[color:var(--v4-ink)]">
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  );
}

export function PwaHomePrompt({ eligible }: { eligible: boolean }) {
  const pwa = usePwaInstall();
  const [installing, setInstalling] = useState(false);

  if (
    !pwa.ready ||
    !shouldShowHomePrompt({
      eligible,
      dismissed: pwa.dismissed,
      standalone: pwa.standalone,
    })
  ) {
    return null;
  }

  async function onInstall() {
    setInstalling(true);
    try {
      await pwa.install();
    } finally {
      setInstalling(false);
    }
  }

  return (
    <section
      className={`${v4Card} mt-4`}
      aria-labelledby="pwa-home-prompt-title"
    >
      <h2
        id="pwa-home-prompt-title"
        className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold"
      >
        Add to your home screen
      </h2>
      <p className={`${v4Muted} mt-1`}>
        Open the Dashboard from your home screen, with no browser bars.
      </p>

      {!pwa.canNativeInstall && pwa.platform === "ios" ? (
        <PwaPlatformSteps platform="ios" />
      ) : null}
      {!pwa.canNativeInstall && pwa.platform === "android" ? (
        <PwaPlatformSteps platform="android" />
      ) : null}
      {!pwa.canNativeInstall && pwa.platform === "other" ? (
        <p className={`${v4Muted} mt-3`}>
          Use the install option in your browser menu, or open the{" "}
          <Link href="/dashboard/you#add-to-home" className="underline">
            You tab
          </Link>{" "}
          for iPhone and Android steps.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {pwa.canNativeInstall ? (
          <button
            type="button"
            className={v4BtnPrimary}
            onClick={onInstall}
            disabled={installing}
          >
            Add to home screen
          </button>
        ) : null}
        <button type="button" className={v4BtnSecondary} onClick={pwa.dismiss}>
          Not now
        </button>
      </div>
    </section>
  );
}
