"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { saveExamDeadline } from "@/lib/profile-actions";
import { v4Muted } from "@/lib/v4/ui";
import { v4Toast } from "@/lib/v4/toast";

export function ExamDatePicker({
  examDate,
  compact = false,
}: {
  examDate: string | null;
  compact?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(examDate ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const lock = useRef(false);

  function save(next: string) {
    if (lock.current) return;
    lock.current = true;
    const prev = value;
    setValue(next);
    setMsg(null);
    const fd = new FormData();
    fd.set("target_exam_date", next);
    start(async () => {
      try {
        const result = await saveExamDeadline(fd);
        if (!result.ok) {
          setValue(prev);
          setMsg(result.error);
          return;
        }
        v4Toast("Exam date saved");
        router.refresh();
      } finally {
        lock.current = false;
      }
    });
  }

  return (
    <div className={compact ? "" : "mt-3"}>
      <label className={`${v4Muted} mb-1 block text-xs font-semibold`}>
        Exam date
      </label>
      <input
        type="date"
        value={value}
        aria-busy={pending}
        disabled={pending}
        onChange={(e) => save(e.target.value)}
        className="min-h-11 w-full rounded-[var(--v4-radius-button)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] px-3 text-sm text-[color:var(--v4-ink)]"
      />
      {msg ? (
        <p className="mt-1 text-xs text-[color:var(--v4-ink-secondary)]" role="status">
          {msg}
        </p>
      ) : null}
      {!compact && !value ? (
        <p className={`${v4Muted} mt-2`}>When is your exam?</p>
      ) : null}
    </div>
  );
}
