"use client";

import { useRouter } from "next/navigation";
import { AiTutorPanel } from "@/components/pmq/AiTutorPanel";
import type { AvatarId } from "@/lib/avatars";
import { readV4LastNavHrefClient } from "@/lib/v4/last-nav";

type V4SlyTabTutorProps = {
  priceCents: number;
  courseId: string;
  returnPath: string;
  courseComplete: boolean;
  userFirstName: string;
  userAvatarId: AvatarId;
};

/**
 * v4 Sly tab (LIC-228): on phones the tutor opens immediately; close returns
 * to the last non-Sly tab.
 */
export function V4SlyTabTutor(props: V4SlyTabTutorProps) {
  const router = useRouter();

  return (
    <AiTutorPanel
      {...props}
      isUnlocked
      loNumber={1}
      v4SlyTab
      onV4MobileClose={() => router.push(readV4LastNavHrefClient())}
    />
  );
}