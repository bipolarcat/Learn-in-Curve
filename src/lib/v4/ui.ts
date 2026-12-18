/** Shared press, hover and focus for every tappable v4 control (LIC-230). */
export const v4Focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-ground)]";

/** Instant press, eased release. Timing lives in v4-tokens.css (LIC-254). */
export const v4Press = "v4-press";

export const v4Hover =
  "hover:bg-[color:color-mix(in_srgb,var(--v4-sage)_80%,transparent)]";

export const v4Interactive = `${v4Press} ${v4Hover} ${v4Focus}`;

export const v4Page =
  "mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-8 lg:max-w-4xl";

/** Course tab and other calm reading pages (about 720px). */
export const v4Reading =
  "mx-auto w-full max-w-[720px] px-4 py-5 sm:px-6 sm:py-8";

/** Lesson body inside the existing page padding. */
export const v4ReadingColumn = "mx-auto w-full min-w-0 max-w-[720px]";

export const v4Card =
  "rounded-[var(--v4-radius-card)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] p-4 sm:p-5";

export const v4CardQuiet =
  "rounded-[var(--v4-radius-card)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] p-4 sm:p-5";

export const v4BtnPrimary =
  `inline-flex min-h-11 items-center justify-center rounded-[var(--v4-radius-button)] bg-[color:var(--v4-action)] px-4 text-sm font-semibold text-[color:var(--v4-ground)] ${v4Press} ${v4Focus} hover:opacity-95 disabled:pointer-events-none disabled:opacity-60`;

export const v4BtnSecondary =
  `inline-flex min-h-11 items-center justify-center rounded-[var(--v4-radius-button)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] px-4 text-sm font-semibold text-[color:var(--v4-ink)] ${v4Interactive} disabled:pointer-events-none disabled:opacity-60`;

/** Quiz-style option. Selected, correct and wrong colours snap. Press is instant. */
export function v4Choice(
  state: "idle" | "selected" | "correct" | "wrong" | "muted",
): string {
  const tone =
    state === "correct"
      ? "border-2 border-[#1F7A46] bg-[#CDEBD6] text-[color:var(--v4-ink)]"
      : state === "wrong"
        ? "border-2 border-[#B3261E] bg-[#F6D0CB] text-[color:var(--v4-ink)]"
        : state === "selected"
          ? "border-2 border-[color:var(--v4-ink)] bg-[color:var(--v4-sage)]"
          : state === "muted"
            ? "border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] opacity-45"
            : "border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)]";
  return `min-h-11 w-full break-words rounded-[var(--v4-radius-button)] px-3 py-2 text-left text-sm ${v4Press} ${v4Focus} disabled:pointer-events-none ${tone}`;
}

export function v4ChoiceMark(state: "idle" | "selected" | "correct" | "wrong" | "muted"): string {
  if (state === "correct") return " ✓";
  if (state === "wrong") return " ✗";
  return "";
}

export const v4Row =
  `flex min-h-11 w-full items-center justify-between gap-3 rounded-[var(--v4-radius-button)] bg-[color:var(--v4-ground)] px-3 py-2 text-left text-sm font-semibold text-[color:var(--v4-ink)] no-underline ${v4Interactive}`;

export const v4H1 =
  "font-[family-name:var(--v4-font-display)] text-2xl font-extrabold tracking-tight text-[color:var(--v4-ink)] sm:text-3xl";

export const v4Muted =
  "text-sm text-[color:var(--v4-ink-secondary)]";
