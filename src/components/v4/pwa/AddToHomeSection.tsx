"use client";

import { useState } from "react";
import { PwaPlatformSteps } from "@/components/v4/pwa/PwaHomePrompt";
import { usePwaInstall } from "@/components/v4/pwa/PwaInstallProvider";
import { v4BtnPrimary, v4Card, v4Muted } from "@/lib/v4/ui";

/** Permanent home-screen steps on the You tab. Not gated on study days. */
export function AddToHomeSection() {
  const pwa = usePwaInstall();
  const [installing, setInstalling] = useState(false);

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
      id="add-to-home"
      className={`${v4Card} mt-4 scroll-mt-24`}
      aria-labelledby="add-to-home-title"
    >
      <h2
        id="add-to-home-title"
        className="font-[family-name:var(--v4-font-display)] text-lg font-extrabold"
      >
        Add to home screen
      </h2>
      <p className={`${v4Muted} mt-1`}>
        The icon opens the Dashboard with no browser bars.
      </p>
      {pwa.ready && pwa.standalone ? (
        <p className={`${v4Muted} mt-2`}>You are in the home screen app.</p>
      ) : null}
      {pwa.canNativeInstall ? (
        <button
          type="button"
          className={`${v4BtnPrimary} mt-3`}
          onClick={onInstall}
          disabled={installing}
        >
          Add to home screen
        </button>
      ) : null}
      <h3 className="mt-4 text-sm font-semibold text-[color:var(--v4-ink)]">
        iPhone
      </h3>
      <PwaPlatformSteps platform="ios" />
      <h3 className="mt-4 text-sm font-semibold text-[color:var(--v4-ink)]">
        Android
      </h3>
      <PwaPlatformSteps platform="android" />
    </section>
  );
}
