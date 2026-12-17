/**
 * Study reminder schedule (LIC-240). Pure: no database, no send.
 *
 * On by default once an exam date is set. Daily note at the learner's UK
 * time (default 7:00 pm) on study days, plus a countdown 14, 7 and 1 day
 * before the exam. Study days come from learner_study_settings (LIC-239):
 * bit 0 Sunday to bit 6 Saturday. Countdown emails still go out on rest days.
 *
 * Live sends to real learners are not implemented. `test` mode is the only
 * mode that selects anyone, and only ids in V4_APP_USER_IDS.
 */

export const DEFAULT_REMINDER_MINUTE = 19 * 60;
export const REMINDER_TIME_ZONE = "Europe/London";

export type ReminderKind =
  | "daily"
  | "countdown_14"
  | "countdown_7"
  | "countdown_1";

const COUNTDOWN_KIND: Record<number, ReminderKind> = {
  14: "countdown_14",
  7: "countdown_7",
  1: "countdown_1",
};

const WEEKDAY_INDEX: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export type ReminderPrefs = {
  enabled: boolean;
  /** Minutes after midnight in Europe/London. */
  sendMinute: number;
};

export type ReminderCandidate = ReminderPrefs & {
  examDate: string | null;
  /** `${kind}:${sendKey}` already recorded. */
  sentClaims: readonly string[];
  /**
   * False skips the daily email. Countdown emails still send.
   * Omitted means today is a study day (no row, or the study-day table is missing).
   */
  studyDay?: boolean;
};

/** Result of reading learner_study_settings.study_day_mask for one learner. */
export type StudyDayLookup = {
  /** True when the table is missing or the query failed. */
  failed: boolean;
  /** Null when this learner has no row. */
  mask: number | null;
};

export type LondonClock = {
  date: string;
  minuteOfDay: number;
  isoWeekday: number;
};

export function reminderSendMode(raw: string | undefined): "off" | "test" {
  return raw?.trim().toLowerCase() === "test" ? "test" : "off";
}

/**
 * True when this run must not send.
 * `STUDY_REMINDERS_DRY_RUN=1`, `?dry=1`, or the older `?dryRun=1`.
 */
export function reminderDryRunRequested(
  searchParams: { get(name: string): string | null },
  envDry: string | undefined,
): boolean {
  if (envDry?.trim() === "1") return true;
  return searchParams.get("dry") === "1" || searchParams.get("dryRun") === "1";
}

export function parseUserIdList(raw: string | undefined): string[] {
  const seen = new Set<string>();
  for (const part of (raw ?? "").split(",")) {
    const id = part.trim();
    if (id) seen.add(id);
  }
  return [...seen];
}

/**
 * True only for an allowlisted id while send mode is exactly `test`.
 * `live`, `on`, empty, and anything else stay off.
 */
export function reminderRecipientAllowed(
  userId: string,
  env: { STUDY_REMINDERS_SEND?: string; V4_APP_USER_IDS?: string },
): boolean {
  if (reminderSendMode(env.STUDY_REMINDERS_SEND) !== "test") return false;
  return parseUserIdList(env.V4_APP_USER_IDS).includes(userId);
}

export function defaultReminderPrefs(): ReminderPrefs {
  return {
    enabled: true,
    sendMinute: DEFAULT_REMINDER_MINUTE,
  };
}

export function normalizeSendMinute(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 1439) return DEFAULT_REMINDER_MINUTE;
  return n;
}

/**
 * Date.getDay() bit for a London ISO weekday (Monday = 1 ... Sunday = 7).
 * Bit 0 is Sunday, bit 6 is Saturday. Same as LIC-239's study_day_mask.
 */
export function londonWeekdayBit(isoWeekday: number): number | null {
  if (isoWeekday === 7) return 0;
  if (isoWeekday >= 1 && isoWeekday <= 6) return isoWeekday;
  return null;
}

/**
 * True when this London weekday is a study day.
 * A missing mask (no settings row) means every day.
 */
export function maskIncludesLondonWeekday(
  mask: number | null | undefined,
  isoWeekday: number,
): boolean {
  if (mask == null) return true;
  const n = typeof mask === "number" ? mask : Number(mask);
  if (!Number.isInteger(n) || n < 0 || n > 127) return true;
  const bit = londonWeekdayBit(isoWeekday);
  if (bit == null) return true;
  return (n & (1 << bit)) !== 0;
}

/**
 * No row, a missing table, or any query error means every day.
 * A saved mask of 0 means every day is a rest day.
 */
export function studyDayFromLookup(
  lookup: StudyDayLookup,
  isoWeekday: number,
): boolean {
  if (lookup.failed) return true;
  return maskIncludesLondonWeekday(lookup.mask, isoWeekday);
}

export function londonClock(now: Date): LondonClock {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: REMINDER_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(now);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  const minute = Number(get("minute"));
  const weekday = get("weekday");
  const isoKey = Object.keys(WEEKDAY_INDEX).find((key) => weekday.startsWith(key));

  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minuteOfDay: hour * 60 + minute,
    isoWeekday: isoKey ? WEEKDAY_INDEX[isoKey]! : 0,
  };
}

/** Whole calendar days from the London date of `now` until `examDate`. */
export function calendarDaysUntil(
  examDate: string | null | undefined,
  londonDate: string,
): number | null {
  const exam = examDate?.slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(exam)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(londonDate)) return null;
  const [ey, em, ed] = exam.split("-").map(Number);
  const [ty, tm, td] = londonDate.split("-").map(Number);
  const examUtc = Date.UTC(ey!, em! - 1, ed!);
  const todayUtc = Date.UTC(ty!, tm! - 1, td!);
  return Math.round((examUtc - todayUtc) / 86_400_000);
}

export function reminderClaim(
  kind: ReminderKind,
  londonDate: string,
  examDate: string,
): string {
  if (kind === "daily") return `${kind}:${londonDate}`;
  return `${kind}:${examDate.slice(0, 10)}`;
}

export type ReminderPlanUser = ReminderCandidate & { userId: string };

export type ReminderDelivery = {
  userId: string;
  kind: ReminderKind;
  sendKey: string;
};

/**
 * Who would get which email. A dry run fills `due` and sends nothing
 * (`deliveries` stays empty). An already recorded claim is not due again.
 */
export function planReminderDeliveries(input: {
  dryRun: boolean;
  now: Date;
  users: readonly ReminderPlanUser[];
}): {
  due: { userId: string; kinds: ReminderKind[] }[];
  skipped: number;
  deliveries: ReminderDelivery[];
} {
  const clock = londonClock(input.now);
  const due: { userId: string; kinds: ReminderKind[] }[] = [];
  const deliveries: ReminderDelivery[] = [];
  let skipped = 0;

  for (const user of input.users) {
    const kinds = dueReminderKinds(user, input.now);
    const exam = user.examDate?.slice(0, 10) ?? "";
    if (kinds.length === 0 || !/^\d{4}-\d{2}-\d{2}$/.test(exam)) continue;
    due.push({ userId: user.userId, kinds });
    if (input.dryRun) {
      skipped += kinds.length;
      continue;
    }
    for (const kind of kinds) {
      const claim = reminderClaim(kind, clock.date, exam);
      deliveries.push({
        userId: user.userId,
        kind,
        sendKey: claim.slice(kind.length + 1),
      });
    }
  }

  return { due, skipped, deliveries };
}

export function dueReminderKinds(
  candidate: ReminderCandidate,
  now: Date,
): ReminderKind[] {
  if (!candidate.enabled) return [];
  const exam = candidate.examDate?.slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(exam)) return [];

  const clock = londonClock(now);
  if (clock.minuteOfDay < candidate.sendMinute) return [];

  const days = calendarDaysUntil(exam, clock.date);
  if (days == null || days < 0) return [];

  const sent = new Set(candidate.sentClaims);
  const due: ReminderKind[] = [];

  if (candidate.studyDay !== false) {
    const daily = reminderClaim("daily", clock.date, exam);
    if (!sent.has(daily)) due.push("daily");
  }

  const countdown = COUNTDOWN_KIND[days];
  if (countdown && !sent.has(reminderClaim(countdown, clock.date, exam))) {
    due.push(countdown);
  }

  return due;
}

export function formatReminderTime(sendMinute: number): string {
  const minute = normalizeSendMinute(sendMinute);
  const hour = Math.floor(minute / 60);
  const mins = minute % 60;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const suffix = hour < 12 ? "am" : "pm";
  return `${hour12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function reminderHourOptions(): number[] {
  return Array.from({ length: 24 }, (_, hour) => hour * 60);
}
