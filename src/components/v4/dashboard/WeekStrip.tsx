import { v4Card, v4Muted } from "@/lib/v4/ui";
import type { WeekStripDay } from "@/lib/v4/week-strip";

export function WeekStrip({ days }: { days: WeekStripDay[] }) {
  const hasRest = days.some((day) => day.rest);
  return (
    <section className={v4Card}>
      <h2 className="font-[family-name:var(--v4-font-display)] text-xl font-extrabold text-[color:var(--v4-ink)]">
        This week
      </h2>
      <p className={`${v4Muted} mt-1`}>
        {hasRest
          ? "Days you studied. A dashed day is a rest day."
          : "Days you studied, from your streak."}
      </p>
      <ol className="mt-4 grid grid-cols-7 gap-1.5">
        {days.map((day) => (
          <li key={day.date} className="flex flex-col items-center gap-1">
            <span className="text-[11px] font-semibold text-[color:var(--v4-ink-secondary)]">
              {day.weekday}
            </span>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                day.studied
                  ? "bg-[color:var(--v4-green)] text-[color:var(--v4-ground)]"
                  : day.rest
                    ? "border border-dashed border-[color:var(--v4-green)] bg-[color:var(--v4-ground)] text-[color:var(--v4-green)]"
                    : "border border-[color:var(--v4-sage-line)] text-[color:var(--v4-ink-secondary)]"
              } ${day.isToday ? "ring-2 ring-[color:var(--v4-orange)] ring-offset-2 ring-offset-[color:var(--v4-sage)]" : ""}`}
              title={day.rest ? `Rest day ${day.date}` : day.date}
              aria-label={
                day.studied
                  ? `Studied ${day.date}`
                  : day.rest
                    ? `Rest day ${day.date}`
                    : day.date
              }
            >
              {Number(day.date.slice(8))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
