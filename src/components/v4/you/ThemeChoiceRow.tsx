"use client";

import { useEffect, useState } from "react";
import { saveThemePreference } from "@/lib/profile-actions";
import { setDocumentTheme, type ThemeChoice } from "@/lib/theme-routes";
import { v4BtnSecondary } from "@/lib/v4/ui";

/**
 * Light / dark only. "Match device" is not offered: LIC-114 never consults
 * prefers-color-scheme.
 */
export function ThemeChoiceRow({ initial }: { initial: ThemeChoice }) {
  const [choice, setChoice] = useState<ThemeChoice>(initial);

  useEffect(() => {
    setChoice(initial);
  }, [initial]);

  function pick(next: ThemeChoice) {
    const prev = choice;
    setChoice(next);
    setDocumentTheme(next);
    void saveThemePreference(next).then((result) => {
      if (!result.ok) {
        setChoice(prev);
        setDocumentTheme(prev);
      }
    });
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {(["light", "dark"] as const).map((value) => (
        <button
          key={value}
          type="button"
          className={`${v4BtnSecondary} ${
            choice === value
              ? "!border-[color:var(--v4-green)] !bg-[color:var(--v4-sage)]"
              : ""
          }`}
          aria-pressed={choice === value}
          onClick={() => pick(value)}
        >
          {value === "light" ? "Light" : "Dark"}
        </button>
      ))}
    </div>
  );
}
