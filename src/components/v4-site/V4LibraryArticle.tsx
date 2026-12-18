import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { FreeMockExamLink } from "@/components/FreeMockExamLink";
import { LibraryPracticeQuiz } from "@/components/library/LibraryPracticeQuiz";
import { LibrarySoftNavLink } from "@/components/library/LibrarySoftNavLink";
import { SoftNavBackLink } from "@/components/SoftNavBackLink";
import { MarkdownBlock } from "@/components/pmq/MarkdownBlock";
import { V4InkStar } from "@/components/v4-site/shapes";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";
import { V4LibraryMarks } from "@/components/v4-site/V4LibraryMarks";
import "@/components/v4-site/v4-library-article.css";
import { v4SiteLinks } from "@/components/v4-site/links";
import { buildLibraryJsonLd } from "@/components/library/LibraryArticle";
import { LIBRARY_AUTHOR } from "@/content/library/author";
import {
  getLibraryPage,
  pageHasTodoCopy,
  type LibraryPage,
} from "@/content/library";
import { FREE_MOCK_EXAMS } from "@/lib/free-mock/config";
import { LIBRARY_HUB_APM_DISCLAIMER } from "@/lib/legal-copy";
import {
  V4_LIBRARY_MOCK_BUTTON,
  V4_LIBRARY_MOCK_TITLE,
  formatLibraryUpdated,
  libraryMockAsideCopy,
  libraryReadLabel,
  libraryReadMinutes,
  v4LibraryCategoryLabel,
} from "@/lib/v4/library-site";

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2";

export function V4LibraryArticle({ page }: { page: LibraryPage }) {
  const related = (page.related ?? [])
    .map((slug) => getLibraryPage(slug))
    .filter((item): item is LibraryPage => Boolean(item));
  const showPlaceholderBanner = pageHasTodoCopy(page) || page.status === "draft";
  const readLabel = libraryReadLabel(
    libraryReadMinutes([
      page.answerFirst,
      page.body,
      ...page.faqs.map((faq) => `${faq.question} ${faq.answer}`),
    ]),
  );
  const mockCopy = libraryMockAsideCopy(
    FREE_MOCK_EXAMS["apm-pmq"].questionCount,
  );

  return (
    <V4SiteFrame>
      <article className="v4-library-article">
        {buildLibraryJsonLd(page).map((ld, i) => (
          <script
            key={i}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
          />
        ))}

        <header className="relative overflow-hidden bg-[color:var(--v4-peach)]">
          <div
            aria-hidden
            className="absolute -right-16 -top-20 size-[340px] rounded-full bg-[color:var(--v4-orange)] opacity-35"
          />
          <V4InkStar className="pointer-events-none absolute bottom-8 right-[12%] z-0 hidden w-[50px] sm:block" />
          <div className={`relative z-10 mx-auto max-w-[1280px] pb-16 pt-14 ${pad}`}>
            <SoftNavBackLink
              href="/library"
              label="Library"
              busyLabel="Opening the library"
              className="!h-auto !font-v4-body !text-[15px] !font-semibold !text-[color:var(--v4-ink)] hover:!text-[color:var(--v4-ink)]"
            />
            <div className="mt-5 flex max-w-[760px] flex-col gap-4">
              <span className="w-fit rounded-full bg-[color:var(--v4-ink)] px-3.5 py-1.5 text-[13px] font-semibold text-white">
                {v4LibraryCategoryLabel(page.group)}
              </span>
              <h1 className="m-0 font-v4-display text-[clamp(38px,4.6vw,62px)] font-extrabold leading-[1.02] tracking-[-0.04em]">
                {page.title}
              </h1>
              <p className="m-0 text-[15px] font-medium">
                {readLabel}
                {". Updated "}
                <time dateTime={page.updatedAt}>{formatLibraryUpdated(page.updatedAt)}</time>
              </p>
              {showPlaceholderBanner ? (
                <p className="m-0 text-[12px] text-[color:var(--v4-ink-secondary)]">
                  Draft / placeholder copy. Not for indexing.
                </p>
              ) : null}
            </div>
          </div>
        </header>

        <section
          className={`mx-auto flex max-w-[1280px] flex-wrap items-start gap-8 py-16 sm:gap-14 ${pad}`}
        >
          <div className="v4-library-reading min-w-0 max-w-[720px] flex-[1_1_560px] text-[18px] leading-[1.75]">
            <div className="v4-library-tldr">
              <p className="v4-library-tldr-label">TL;DR</p>
              <p className="m-0 text-[21px] font-medium leading-[1.6] text-[color:var(--v4-ink)]">
                {page.answerFirst}
              </p>
            </div>
            <MarkdownBlock content={page.body} className="pmq-markdown--library-core v4-library-prose" />
            <V4LibraryMarks />

            {page.practice?.length ? (
              <div className="v4-library-test">
                <LibraryPracticeQuiz
                  slug={page.slug}
                  questions={page.practice}
                  look="v4"
                />
              </div>
            ) : null}

            {page.sources?.length ? (
              <section className="mt-10" aria-labelledby="library-sources-heading">
                <h2
                  id="library-sources-heading"
                  className="m-0 font-v4-display text-[30px] font-extrabold leading-[1.15] tracking-[-0.02em]"
                >
                  Sources
                </h2>
                <ul className="mt-3 space-y-2 text-[16px] leading-relaxed">
                  {page.sources.map((src) => (
                    <li key={src.url}>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`rounded-sm font-semibold text-[color:var(--v4-action)] underline-offset-2 hover:text-[color:var(--v4-ink)] hover:underline ${focusRing}`}
                      >
                        {src.label}
                      </a>
                      <span className="text-[color:var(--v4-ink-secondary)]">
                        {" "}
                        ({src.publisher})
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="mt-10 flex items-center gap-3 border-t border-[color:var(--v4-sage-line)] pt-6">
              <div className="relative size-11 shrink-0 overflow-hidden rounded-full border border-[color:var(--v4-sage-line)] bg-white">
                <Image
                  src={LIBRARY_AUTHOR.imageSrc}
                  alt={LIBRARY_AUTHOR.imageAlt}
                  fill
                  sizes="44px"
                  className="object-cover object-top"
                />
              </div>
              <div className="min-w-0">
                <p className="m-0 text-[14px] font-semibold">
                  <Link
                    href={LIBRARY_AUTHOR.url}
                    rel="author"
                    className={`rounded-sm text-[color:var(--v4-ink)] underline-offset-2 hover:underline ${focusRing}`}
                  >
                    {LIBRARY_AUTHOR.name}
                  </Link>
                </p>
                <p className="m-0 mt-0.5 flex flex-wrap items-center gap-x-1 text-[12.5px] text-[color:var(--v4-ink-secondary)]">
                  <span>Founder,</span>
                  <span className="inline-flex items-center gap-1">
                    <span>Learn in Curve</span>
                    <Logo size={14} className="h-3.5 w-3.5" alt="" />
                  </span>
                </p>
              </div>
            </div>

            <section className="mt-12" aria-labelledby="library-faq-heading">
              <h2
                id="library-faq-heading"
                className="m-0 font-v4-display text-[30px] font-extrabold leading-[1.15] tracking-[-0.02em]"
              >
                Frequently asked questions
              </h2>
              <div className="mt-4 border-t border-[color:var(--v4-sage-line)]">
                {page.faqs.map((faq, index) => (
                  <details
                    key={faq.question}
                    open={index === 0}
                    className="border-b border-[color:var(--v4-sage-line)] py-3"
                  >
                    <summary className="cursor-pointer py-2 text-[16px] font-semibold">
                      {faq.question}
                    </summary>
                    <p className="m-0 pb-2 text-[16px] leading-[1.65] text-[color:var(--v4-ink-secondary)]">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>

            <p className="mt-12 border-t border-[color:var(--v4-sage-line)] pt-6 text-[12px] leading-snug text-[color:var(--v4-ink-secondary)]">
              {LIBRARY_HUB_APM_DISCLAIMER}
            </p>
          </div>

          <aside className="flex w-full min-w-0 flex-[1_1_280px] flex-col gap-4 lg:sticky lg:top-6 lg:w-[340px] lg:max-w-[340px] lg:flex-none">
            <div className="relative flex flex-col gap-3.5 overflow-hidden rounded-[24px] bg-[color:var(--v4-green)] p-7 text-[color:var(--v4-ground)]">
              <div
                aria-hidden
                className="absolute -bottom-10 -right-10 size-[140px] rounded-full bg-[color:var(--v4-peach)] opacity-90"
              />
              <span className="relative font-v4-display text-[24px] font-extrabold leading-[1.15]">
                {V4_LIBRARY_MOCK_TITLE}
              </span>
              <span className="relative text-[15px] leading-[1.55] text-[color:var(--v4-site-link)]">
                {mockCopy}
              </span>
              <FreeMockExamLink
                href={v4SiteLinks.pmqMock}
                className={`v4-site-tap relative inline-flex min-h-11 items-center self-start rounded-[12px] bg-[color:var(--v4-ground)] px-5 py-3.5 text-[16px] font-semibold text-[color:var(--v4-ink)] no-underline ${focusRing} focus-visible:ring-offset-[color:var(--v4-green)]`}
                label={V4_LIBRARY_MOCK_BUTTON}
                location="library_end"
                showArrow={false}
                from="library"
                freeMockCta={{ location: "library_end", slug: page.slug }}
              />
            </div>

            {related.length > 0 ? (
              <div className="v4-library-next text-[15px]">
                <h2 id="library-related-heading" className="m-0 text-[15px] font-semibold">
                  Read next
                </h2>
                {related.slice(0, 4).map((item) => (
                  <LibrarySoftNavLink
                    key={item.slug}
                    href={`/library/${item.slug}`}
                    busyLabel={`Opening ${item.title}`}
                    className={`text-[15px] font-medium text-[color:var(--v4-ink)] no-underline hover:text-[color:var(--v4-action)] ${focusRing}`}
                  >
                    {item.title}
                  </LibrarySoftNavLink>
                ))}
              </div>
            ) : null}
          </aside>
        </section>
      </article>
    </V4SiteFrame>
  );
}
