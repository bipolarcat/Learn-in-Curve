"use client";

import { useEffect, useState } from "react";
import { saveThemePreference } from "@/lib/profile-actions";
import { setDocumentTheme, type ThemeChoice } from "@/lib/theme-routes";
import { v4BtnSecondary } from "@/lib/v4/ui";

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match device" },
];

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
    <div className="grid grid-cols-3 gap-2">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`${v4BtnSecondary} ${
            choice === option.value
              ? "!border-[color:var(--v4-green)] !bg-[color:var(--v4-sage)]"
              : ""
          }`}
          aria-pressed={choice === option.value}
          onClick={() => pick(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
