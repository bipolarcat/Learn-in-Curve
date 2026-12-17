import Link from "next/link";
import { v4BtnPrimary, v4Card, v4Muted } from "@/lib/v4/ui";

export function PocketPracticeCard() {
  return (
    <section className={`${v4Card} mt-4`} data-pocket-practice="card">
      <h2 className="font-[family-name:var(--v4-font-display)] text-xl font-extrabold text-[color:var(--v4-ink)]">
        Pocket practice
      </h2>
      <p className={`${v4Muted} mt-1`}>
        5 questions in 2 minutes, from your misses first.
      </p>
      <Link
        href="/dashboard/pocket"
        className={`${v4BtnPrimary} mt-4 w-full sm:w-auto`}
      >
        Start
      </Link>
    </section>
  );
}
