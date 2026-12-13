"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "@/components/v4/AppShell";
import { isV4ShellPath } from "@/lib/v4/shell-paths";
import type { OwnedCourseOption } from "@/lib/v4/active-course";

type V4ShellGateProps = {
  enabled: boolean;
  courses: OwnedCourseOption[];
  activeSlug: string | null;
  examDate: string | null;
  children: React.ReactNode;
};

/**
 * Wraps with AppShell only on v4 shell paths (skips preview / pricing).
 */
export function V4ShellGate({
  enabled,
  courses,
  activeSlug,
  examDate,
  children,
}: V4ShellGateProps) {
  const pathname = usePathname();
  if (!enabled || !isV4ShellPath(pathname)) {
    return <>{children}</>;
  }

  return (
    <AppShell courses={courses} activeSlug={activeSlug} examDate={examDate}>
      {children}
    </AppShell>
  );
}
