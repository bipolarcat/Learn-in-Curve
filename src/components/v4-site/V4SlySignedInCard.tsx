import Link from "next/link";
import type { SlyTutorSignedInCopy } from "@/lib/v4/sly-page-cta";

/** Signed-in visitors get a short card, never an empty chat (LIC-276). */
export function V4SlySignedInCard({ copy }: { copy: SlyTutorSignedInCopy }) {
  return (
    <div className="flex flex-col gap-4 rounded-[28px] border-[1.5px] border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)] p-6 shadow-[0_18px_36px_rgb(30_23_19_/_0.1)]">
      <p className="m-0 text-[14px] font-semibold text-[color:var(--v4-ink)]">
        Sly
      </p>
      <p className="m-0 text-[18px] font-semibold tracking-[-0.02em] text-[color:var(--v4-ink)]">
        {copy.title}
      </p>
      <p className="m-0 text-[15px] leading-relaxed text-[color:var(--v4-site-copy)]">
        {copy.body}
      </p>
      <Link
        href={copy.href}
        className="v4-site-tap inline-flex min-h-11 items-center self-start rounded-[14px] bg-[color:var(--v4-action)] px-5 py-3 text-[15px] font-semibold text-white no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2"
      >
        {copy.button}
      </Link>
    </div>
  );
}
