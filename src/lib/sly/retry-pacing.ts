/**
 * Sly retry offers and exam-date pacing (LIC-248).
 *
 * Due misses are offered before any new learning outcome.
 * More than 21 days out: not started, then weak.
 * 21 to 8 days, and no exam date: weak, then shaky.
 * The last 7 days hand over to exam week (no new learning outcome).
 */

import type { MasteryBand } from "@/lib/sly/mastery";

export type SlyPacingMode = "far" | "middle" | "exam_week";

export type PacingBandRow = {
  loNumber: number;
  band: MasteryBand;
};

export type RecallMiss = {
  activityType: string;
  item: string | null;
  chosen: string | null;
  at: Date;
};

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const FAR_BANDS: MasteryBand[] = ["not_started", "weak"];
const MIDDLE_BANDS: MasteryBand[] = ["weak", "shaky"];

/**
 * Three pacing modes. No exam date uses the middle setting.
 * A date already in the past is also middle: exam week is only the last 7 days.
 */
export function slyPacingMode(daysUntilExam: number | null): SlyPacingMode {
  if (daysUntilExam == null) return "middle";
  if (daysUntilExam > 21) return "far";
  if (daysUntilExam >= 8) return "middle";
  if (daysUntilExam >= 0) return "exam_week";
  return "middle";
}

export function slyPacingNote(
  mode: SlyPacingMode,
  course: "pmq" | "pfq",
): string {
  const unit = course === "pfq" ? "objectives" : "learning outcomes";
  if (mode === "far") {
    return `More than 21 days to go. Sly starts with ${unit} you have not started, then weak ones.`;
  }
  if (mode === "exam_week") {
    const name = course === "pfq" ? "objectives" : "LOs";
    return `Exam week. Mocks, retries and command words. No new ${name}.`;
  }
  return `Sly favours weak and shaky ${unit}.`;
}

/** UTC calendar phrase: today, yesterday, or a weekday name. */
export function retryWhenPhrase(at: Date, now: Date): string {
  if (Number.isNaN(at.getTime()) || Number.isNaN(now.getTime())) return "today";
  const utcDay = (d: Date) =>
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const diff = Math.round((utcDay(now) - utcDay(at)) / DAY_MS);
  if (diff <= 0) return "today";
  if (diff === 1) return "yesterday";
  return WEEKDAYS[at.getUTCDay()];
}

function whenClause(phrase: string): string {
  if (phrase === "today" || phrase === "yesterday") return phrase;
  return `on ${phrase}`;
}

export function deckRetryOffer(lastMissedAt: Date, now: Date): string {
  return `You got this wrong ${whenClause(retryWhenPhrase(lastMissedAt, now))}. Want another go?`;
}

function tidy(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text || text.length > 80) return null;
  if (/^[0-9a-f]{8}-[0-9a-f-]{20,}$/i.test(text)) return null;
  return text;
}

export function recallRetryOffer(miss: RecallMiss, now: Date): string {
  const when = whenClause(retryWhenPhrase(miss.at, now));
  const item = tidy(miss.item);
  const chosen = tidy(miss.chosen);
  const type = miss.activityType;

  if (type === "pairup" && item && chosen) {
    return `You paired ${item} with ${chosen} in Pair up ${when}. Want another go?`;
  }
  if (type === "groupup" && item && chosen) {
    return `You grouped ${item} into ${chosen} in Group up ${when}. Want another go?`;
  }
  if (type === "lineup") {
    if (chosen) {
      const list = chosen.includes("|")
        ? chosen
            .split("|")
            .map((part) => part.trim())
            .filter(Boolean)
            .join(", ")
        : chosen;
      if (list.length > 0 && list.length <= 80) {
        return `You lined up ${list} in Line up ${when}. Want another go?`;
      }
    }
    return `You put these in the wrong order in Line up ${when}. Want another go?`;
  }
  if (type === "pairup") {
    return `You missed a turn in Pair up ${when}. Want another go?`;
  }
  if (type === "groupup") {
    return `You missed a turn in Group up ${when}. Want another go?`;
  }
  return `You missed a recall turn ${when}. Want another go?`;
}

/**
 * First open LO in the mode's band order.
 * A missing row counts as not started.
 * Exam week returns null: no new learning outcome.
 */
export function pickPacingLo(input: {
  mode: SlyPacingMode;
  planOrder: number[];
  sealed: ReadonlySet<number>;
  bands: PacingBandRow[];
}): number | null {
  if (input.mode === "exam_week") return null;
  const order = input.mode === "far" ? FAR_BANDS : MIDDLE_BANDS;
  const bandOf = new Map<number, MasteryBand>();
  for (const row of input.bands) {
    if (!Number.isInteger(row.loNumber) || row.loNumber < 1) continue;
    bandOf.set(row.loNumber, row.band);
  }
  const open = input.planOrder.filter((n) => !input.sealed.has(n));
  for (const band of order) {
    for (const n of open) {
      const effective = bandOf.get(n) ?? "not_started";
      if (effective === band) return n;
    }
  }
  return null;
}

export function formatRetryCoachSection(input: {
  mode: SlyPacingMode;
  course: "pmq" | "pfq";
  offerText: string | null;
  favouredLo: number | null;
}): string {
  const unit = input.course === "pfq" ? "objective" : "LO";
  const units = input.course === "pfq" ? "objectives" : "learning outcomes";
  const lines = ["Retry and pacing:"];
  if (input.offerText) {
    lines.push(
      `Offer this first, before any new work: ${input.offerText}`,
      "The retry is on the Mistakes deck or in that activity. Do not write a question card for it.",
      "Two correct answers in a row clear a Mistakes deck item. A miss starts its schedule again.",
    );
  } else {
    lines.push("Nothing is due. Do not invent a miss.");
  }
  if (input.mode === "exam_week") {
    lines.push(
      "Pacing: exam week. Hand over to exam week: mocks, retries and command words. Do not start a new learning outcome.",
    );
  } else if (input.mode === "far") {
    lines.push(
      `Pacing: more than 21 days out. Favour ${units} not yet started, then weak ones.`,
    );
  } else {
    lines.push(
      `Pacing: the middle setting (21 to 8 days, or no exam date). Favour weak and shaky ${units}.`,
    );
  }
  if (input.mode !== "exam_week" && input.favouredLo != null) {
    lines.push(`Next favoured ${unit}: ${input.favouredLo}.`);
  }
  return lines.join("\n");
}
