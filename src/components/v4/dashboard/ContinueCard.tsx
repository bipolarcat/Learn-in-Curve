import Link from "next/link";
import { v4BtnSecondary, v4Card, v4Muted } from "@/lib/v4/ui";
import type { V4ContinueState } from "@/lib/v4/load-dashboard";

export function ContinueCard({
  continueStudy,
}: {
  continueStudy: V4ContinueState;
}) {
  if (!continueStudy) return null;

  return (
    <section className={v4Card}>
      <h2 className="font-[family-name:var(--v4-font-display)] text-xl font-extrabold text-[color:var(--v4-ink)]">
        Continue
      </h2>
      <p className={`${v4Muted} mt-1`}>Pick up where you left off.</p>
      <Link href={continueStudy.href} className={`${v4BtnSecondary} mt-4`}>
        {continueStudy.label}
      </Link>
    </section>
  );
}
