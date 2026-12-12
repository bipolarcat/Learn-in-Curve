import { FreeMockExamLink } from "@/components/FreeMockExamLink";
import { LibrarySoftNavLink } from "@/components/library/LibrarySoftNavLink";
import { productActionPrimary } from "@/components/ui/semantic";
import type { LibraryPage } from "@/content/library";

/** Short topic phrase for CTA copy, e.g. "risk management". */
export function libraryTopicLabel(page: LibraryPage): string {
  if (page.group !== "syllabus" || page.loNumber == null) {
    return "the PMQ";
  }
  const stripped = page.title
    .replace(/^APM PMQ\s+/i, "")
    .replace(/\s*\(LO\d+\).*$/i, "")
    .trim();
  return stripped.length > 0 ? stripped.toLowerCase() : "this topic";
}

/** Mid-article headline only - button copy stays separate. */
export function libraryTopicMockLabel(page: LibraryPage): string {
  if (page.group === "syllabus" && page.loNumber != null) {
    return `Test yourself on ${libraryTopicLabel(page)}`;
  }
  return "See where you stand on the PMQ";
}

type LibraryTopicMockCtaProps = {
  page: LibraryPage;
  location: "library_mid" | "library_end" | "library_sticky";
};

/**
 * Mid-article + end-of-article cards, plus phone sticky bar.
 * Headline and button use different words on purpose.
 */
export function LibraryTopicMockCta({
  page,
  location,
}: LibraryTopicMockCtaProps) {
  const stickyLabel =
    page.group === "syllabus" && page.loNumber != null
      ? `Mock: ${libraryTopicLabel(page)}`
      : "Free PMQ mock";

  if (location === "library_sticky") {
    return (
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.08] bg-paper/95 px-3 py-2.5 backdrop-blur sm:hidden">
        <FreeMockExamLink
          className={`${productActionPrimary} w-full !normal-case !tracking-[-0.01em]`}
          label={stickyLabel}
          location={location}
          showArrow={false}
          from="library"
          freeMockCta={{ location, slug: page.slug }}
        />
      </div>
    );
  }

  return (
    <aside className="rounded-xl border border-teal/25 bg-[color-mix(in_srgb,var(--teal)_8%,rgb(var(--paper-rgb)))] px-4 py-4">
      <p className="font-body text-[14px] font-semibold text-ink">
        {libraryTopicMockLabel(page)}
      </p>
      <p className="mt-1 font-body text-[13px] leading-snug text-ink/60">
        15 questions. Instant score. No account needed to start.
      </p>
      <FreeMockExamLink
        className={`${productActionPrimary} mt-3 w-full !normal-case !tracking-[-0.01em] sm:w-auto`}
        label="Start the free mock"
        location={location}
        showArrow={false}
        from="library"
        freeMockCta={{ location, slug: page.slug }}
      />
    </aside>
  );
}

/** Split markdown after the first ## section so a mid-page CTA can sit between. */
export function splitLibraryBodyAfterFirstSection(body: string): {
  before: string;
  after: string;
} {
  const firstHeading = body.search(/\n## /);
  if (firstHeading === -1) return { before: body, after: "" };
  const secondHeading = body.indexOf("\n## ", firstHeading + 1);
  if (secondHeading === -1) return { before: body, after: "" };
  return {
    before: body.slice(0, secondHeading).trimEnd(),
    after: body.slice(secondHeading).trimStart(),
  };
}

export function LibraryRelatedTopics({
  items,
}: {
  items: { slug: string; title: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <section
      className="mx-auto mt-12 max-w-[46rem] pb-4 sm:pb-0"
      aria-labelledby="library-related-heading"
    >
      <h2
        id="library-related-heading"
        className="font-body text-[13px] font-semibold tracking-tight text-ink"
      >
        Related topics
      </h2>
      <ul className="mt-3 grid gap-2" role="list">
        {items.slice(0, 4).map((r) => (
          <li key={r.slug}>
            <LibrarySoftNavLink
              href={`/library/${r.slug}`}
              busyLabel={`Opening ${r.title}`}
              className="flex min-h-11 items-center rounded-lg border border-black/[0.08] px-3 text-[14px] font-medium text-ink hover:bg-sand/40"
            >
              {r.title}
            </LibrarySoftNavLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
