"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AiTutorPanel } from "@/components/pmq/AiTutorPanel";
import type { AvatarId } from "@/lib/avatars";
import { readV4LastNavHrefClient } from "@/lib/v4/last-nav";
import {
  clearV4SlyLessonLo,
  readV4SlyLessonLo,
} from "@/lib/v4/sly-lesson-lo";

type V4SlyTabTutorProps = {
  priceCents: number;
  courseId: string;
  returnPath: string;
  courseComplete: boolean;
  userFirstName: string;
  userAvatarId: AvatarId;
};

/**
 * v4 Sly tab (LIC-228 / LIC-276): full-page chat. Uses the last lesson LO
 * when the learner just left a lesson; otherwise general (no LO 1 pin).
 * Close on phone returns to the last non-Sly tab.
 */
export function V4SlyTabTutor(props: V4SlyTabTutorProps) {
  const router = useRouter();
  const [lessonLo, setLessonLo] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const lo = readV4SlyLessonLo();
    setLessonLo(lo);
    if (lo != null) clearV4SlyLessonLo();
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <div
        className="flex min-h-[50vh] items-center justify-center text-sm text-[color:var(--v4-ink-secondary)]"
        aria-busy
      >
        Loading Sly…
      </div>
    );
  }

  return (
    <AiTutorPanel
      {...props}
      isUnlocked
      v4SlyTab
      generalChat={lessonLo == null}
      {...(lessonLo != null ? { loNumber: lessonLo } : {})}
      onV4MobileClose={() => router.push(readV4LastNavHrefClient())}
    />
  );
}
