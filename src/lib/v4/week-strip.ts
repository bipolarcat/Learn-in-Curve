/**
 * Reconstruct the last 7 calendar days from streak fields only.
 * Days outside the consecutive streak ending at last_activity_date stay empty.
 */

export type WeekStripDay = {
  /** YYYY-MM-DD */
  date: string;
  studied: boolean;
  /** Scheduled day off. A studied rest day stays studied. */
  rest: boolean;
  isToday: boolean;
  weekday: string;
};

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function atNoon(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const d = new Date(`${isoDate}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function buildWeekStrip(input: {
  lastActivityDate: string | null;
  currentStreak: number;
  today?: Date;
  /**
   * Date.getDay() values the learner revises on.
   * Omit for all seven days. Empty means every day is a rest day.
   */
  studyDays?: number[];
}): WeekStripDay[] {
  const today = input.today ? new Date(input.today) : new Date();
  today.setHours(12, 0, 0, 0);

  const streak = Math.max(0, Math.floor(input.currentStreak));
  const last = input.lastActivityDate
    ? atNoon(input.lastActivityDate.slice(0, 10))
    : null;

  const studied = new Set<string>();
  if (last && streak > 0) {
    for (let i = 0; i < streak; i += 1) {
      const d = new Date(last);
      d.setDate(d.getDate() - i);
      studied.add(ymd(d));
    }
  }

  const study =
    input.studyDays == null ? null : new Set(input.studyDays);

  const days: WeekStripDay[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const date = ymd(d);
    const didStudy = studied.has(date);
    days.push({
      date,
      studied: didStudy,
      rest: study != null && !study.has(d.getDay()) && !didStudy,
      isToday: i === 0,
      weekday: WEEKDAYS[d.getDay()] ?? "",
    });
  }
  return days;
}
