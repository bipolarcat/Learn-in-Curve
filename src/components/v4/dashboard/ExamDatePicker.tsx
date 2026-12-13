"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveExamDeadline } from "@/lib/profile-actions";
import { v4BtnPrimary, v4Muted } from "@/lib/v4/ui";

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

  function save(next: string) {
    setValue(next);
    setMsg(null);
    const fd = new FormData();
    fd.set("target_exam_date", next);
    start(async () => {
      const result = await saveExamDeadline(fd);
      if (!result.ok) {
        setMsg(result.error);
        return;
      }
      setMsg("Saved");
      router.refresh();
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
      {compact ? null : (
        <button type="button" className={`${v4BtnPrimary} mt-3 sr-only`}>
          Save date
        </button>
      )}
    </div>
  );
}
