"use client";

import { v4Focus, v4Press } from "@/lib/v4/ui";
import type { CourseStageDef } from "@/lib/course/stages";

const LABELS: Record<string, string> = {
  orient: "Orient",
  learn: "Learn",
  apply: "Polish",
  practice: "Drill",
  drill: "Drill",
  checkpoint: "Lock in",
};

export function V4StageBar<TId extends string>({
  stages,
  currentId,
  unlockedIds,
  onSelect,
  unitLabel,
}: {
  stages: CourseStageDef<TId>[];
  currentId: TId;
  unlockedIds: Set<TId>;
  onSelect: (id: TId) => void;
  unitLabel: string;
}) {
  return (
    <div className="sticky top-0 z-40 border-b border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)]/95 px-3 py-2 backdrop-blur-md md:top-0">
      <p className="mb-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-[color:var(--v4-ink-secondary)]">
        {unitLabel}
      </p>
      <nav aria-label="Lesson stages" className="grid grid-cols-5 gap-1">
        {stages.map((stage) => {
          const current = stage.id === currentId;
          const unlocked = unlockedIds.has(stage.id);
          const label = LABELS[stage.id] ?? stage.label;
          return (
            <button
              key={stage.id}
              type="button"
              disabled={!unlocked}
              aria-current={current ? "step" : undefined}
              onClick={() => unlocked && onSelect(stage.id)}
              className={`min-h-11 rounded-[var(--v4-radius-button)] px-0.5 text-[11px] font-semibold leading-tight sm:text-xs ${v4Press} ${v4Focus} ${
                current
                  ? "bg-[color:var(--v4-sage)] text-[color:var(--v4-green)]"
                  : unlocked
                    ? "text-[color:var(--v4-ink)]"
                    : "cursor-not-allowed text-[color:var(--v4-ink-secondary)] opacity-50"
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function V4StageSegments({
  done,
}: {
  done: readonly boolean[];
}) {
  const filled = done.filter(Boolean).length;
  return (
    <span
      className="flex shrink-0 gap-0.5"
      aria-label={`${filled} of ${done.length} stages`}
    >
      {done.map((isDone, i) => (
        <span
          key={i}
          className={`h-1.5 w-2.5 rounded-full sm:w-3 ${
            isDone
              ? "bg-[color:var(--v4-green)]"
              : "bg-[color:var(--v4-sage-line)]"
          }`}
        />
      ))}
    </span>
  );
}
