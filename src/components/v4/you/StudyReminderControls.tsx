"use client";

import { useRef, useState } from "react";
import { saveStudyReminders } from "@/lib/v4/study-reminder-actions";
import {
  formatReminderTime,
  reminderHourOptions,
} from "@/lib/v4/study-reminders";
import { v4BtnSecondary, v4Muted } from "@/lib/v4/ui";

export function StudyReminderControls({
  initialEnabled,
  initialSendMinute,
}: {
  initialEnabled: boolean;
  initialSendMinute: number;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [sendMinute, setSendMinute] = useState(initialSendMinute);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  function apply(next: { enabled: boolean; sendMinute: number }) {
    if (lock.current) return;
    lock.current = true;
    const prev = { enabled, sendMinute };
    setEnabled(next.enabled);
    setSendMinute(next.sendMinute);
    setError(null);
    setPending(true);
    void saveStudyReminders(next).then((result) => {
      lock.current = false;
      setPending(false);
      if (!result.ok) {
        setEnabled(prev.enabled);
        setSendMinute(prev.sendMinute);
        setError(result.error);
      }
    });
  }

  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={`${v4BtnSecondary} ${
            enabled
              ? "!border-[color:var(--v4-green)] !bg-[color:var(--v4-sage)]"
              : ""
          }`}
          aria-pressed={enabled}
          disabled={pending}
          aria-busy={pending}
          onClick={() => apply({ enabled: true, sendMinute })}
        >
          {pending && enabled ? "Saving..." : "On"}
        </button>
        <button
          type="button"
          className={`${v4BtnSecondary} ${
            !enabled
              ? "!border-[color:var(--v4-green)] !bg-[color:var(--v4-sage)]"
              : ""
          }`}
          aria-pressed={!enabled}
          disabled={pending}
          aria-busy={pending}
          onClick={() => apply({ enabled: false, sendMinute })}
        >
          {pending && !enabled ? "Saving..." : "Off"}
        </button>
      </div>

      <label className={`${v4Muted} mt-3 block`} htmlFor="study-reminder-time">
        Time (UK)
      </label>
      <select
        id="study-reminder-time"
        className="mt-1 min-h-11 w-full rounded-[var(--v4-radius-button)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] px-3 text-sm font-semibold text-[color:var(--v4-ink)]"
        value={sendMinute}
        disabled={pending}
        onChange={(event) =>
          apply({ enabled, sendMinute: Number(event.target.value) })
        }
      >
        {reminderHourOptions().map((minute) => (
          <option key={minute} value={minute}>
            {formatReminderTime(minute)}
          </option>
        ))}
      </select>
      {error ? (
        <p className="mt-2 text-sm text-[color:var(--v4-ink)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
