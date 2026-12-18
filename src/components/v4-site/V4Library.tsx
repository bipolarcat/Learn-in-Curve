"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FreeMockExamLink } from "@/components/FreeMockExamLink";
import { V4PeachCircle, V4ShelfDrawing, V4SquiggleUnderline } from "@/components/v4-site/shapes";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";
import {
  V4_LIBRARY_FILTERS,
  V4_LIBRARY_INTRO,
  libraryMatchesQuery,
  v4LibraryCardMark,
  v4LibraryCategoryLabel,
  v4LibraryTile,
  type V4LibraryCard,
  type V4LibraryFilterId,
} from "@/lib/v4/library-site";

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--v4-ground)]";

type V4LibraryProps = {
  pages: V4LibraryCard[];
  draftCount: number;
};

export function V4Library({ pages, draftCount }: V4LibraryProps) {
  const [filter, setFilter] = useState<V4LibraryFilterId>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const next: Record<V4LibraryFilterId, number> = {
      all: pages.length,
      "exam-prep": 0,
      choosing: 0,
      syllabus: 0,
    };
    for (const page of pages) next[page.group] += 1;
    return next;
  }, [pages]);

  const filtered = useMemo(() => {
    return pages.filter((page) => {
      if (filter !== "all" && page.group !== filter) return false;
      return libraryMatchesQuery(page, query);
    });
  }, [pages, filter, query]);

  return (
    <V4SiteFrame>
      <section
        className={`mx-auto flex max-w-[1280px] flex-wrap items-center gap-10 pb-10 pt-10 ${pad}`}
      >
        <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-4">
          <h1 className="m-0 font-v4-display text-[clamp(42px,5vw,68px)] font-extrabold leading-none tracking-[-0.04em]">
            The{" "}
            <span className="relative inline-block whitespace-nowrap pb-2 text-[color:var(--v4-orange)]">
              Library
              <V4SquiggleUnderline className="pointer-events-none absolute -bottom-1 left-0 h-[18px] w-full" />
            </span>
          </h1>
          <p className="m-0 max-w-[560px] text-[18px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            {V4_LIBRARY_INTRO}
          </p>
          <label
            className="mt-2 flex max-w-[520px] items-center gap-2.5 rounded-[14px] border-[1.5px] border-[color:var(--v4-ink)] bg-white py-1 pl-4 pr-1.5"
            htmlFor="library-search"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
              <path
                d="M16.5 16.5 L21 21"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="sr-only">Search guides</span>
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search guides"
              autoComplete="off"
              className="min-w-0 flex-1 border-0 bg-transparent py-3 font-v4-body text-[16px] text-[color:var(--v4-ink)] outline-none placeholder:text-[color:var(--v4-ink-secondary)]"
            />
          </label>
        </div>
        <div className="relative h-[200px] min-w-[240px] flex-[0_1_360px] sm:h-[260px]">
          <V4PeachCircle className="absolute right-5 top-0 size-[180px] sm:size-[220px]" />
          <V4ShelfDrawing className="absolute left-0 top-8 w-[260px] sm:w-[300px]" />
        </div>
      </section>

      {pages.length === 0 ? (
        <section className={`mx-auto max-w-[1280px] pb-24 ${pad}`}>
          <p className="m-0 font-v4-display text-[28px] font-extrabold tracking-[-0.03em]">
            Guides are being written
          </p>
          <p className="mt-2 max-w-[520px] text-[16px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
            {draftCount} draft page{draftCount === 1 ? "" : "s"} in progress.
            Meanwhile, take the free mock.
          </p>
          <FreeMockExamLink
            className={`v4-site-tap mt-5 inline-flex min-h-11 items-center rounded-[14px] bg-[color:var(--v4-ink)] px-5 py-3.5 text-[16px] font-semibold text-white no-underline ${focusRing}`}
            label="Free PMQ mock exam"
            location="library_hub_empty"
            showArrow={false}
            from="library"
          />
        </section>
      ) : (
        <>
          <section className={`mx-auto max-w-[1280px] ${pad}`}>
            <div
              className="flex flex-wrap gap-2.5 border-b-[1.5px] border-[color:var(--v4-ink)] pb-5"
              role="group"
              aria-label="Category"
            >
              {V4_LIBRARY_FILTERS.map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(item.id)}
                    className={`v4-site-tap inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-[color:var(--v4-ink)] px-[18px] py-2.5 text-[15px] font-semibold ${focusRing} ${
                      active
                        ? "bg-[color:var(--v4-ink)] text-white"
                        : "bg-white text-[color:var(--v4-ink)]"
                    }`}
                  >
                    {item.label}{" "}
                    <span className="opacity-70">{counts[item.id]}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className={`mx-auto max-w-[1280px] pb-24 pt-9 ${pad}`}>
            {filtered.length === 0 ? (
              <div className="max-w-[520px]">
                <p className="m-0 font-v4-display text-[24px] font-extrabold">
                  No guides match
                </p>
                <p className="mt-2 text-[16px] leading-[1.6] text-[color:var(--v4-ink-secondary)]">
                  Try another topic or clear the search.
                </p>
                <button
                  type="button"
                  className={`v4-site-tap mt-4 inline-flex min-h-11 items-center rounded-full border-[1.5px] border-[color:var(--v4-ink)] bg-white px-[18px] text-[15px] font-semibold ${focusRing}`}
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Show all guides
                </button>
              </div>
            ) : (
              <ul className="v4-library-grid">
                {filtered.map((page, index) => {
                  const tile = v4LibraryTile(index);
                  return (
                    <li key={page.slug} className="min-w-0">
                      <Link
                        href={`/library/${page.slug}`}
                        className={`flex h-full flex-col overflow-hidden rounded-[24px] border-[1.5px] border-[color:var(--v4-sage-line)] bg-white text-[color:var(--v4-ink)] no-underline hover:border-[color:var(--v4-ink)] ${focusRing}`}
                      >
                        <div
                          className="v4-library-tile relative h-[130px] overflow-hidden"
                          data-tile={tile}
                        >
                          <span className="v4-library-blob" aria-hidden />
                          <span className="v4-library-mark">{v4LibraryCardMark(page)}</span>
                        </div>
                        <span className="flex flex-col gap-2.5 px-[22px] pb-6 pt-5">
                          <span className="text-[13px] font-semibold text-[color:var(--v4-green)]">
                            {v4LibraryCategoryLabel(page.group)}
                          </span>
                          <span className="font-v4-display text-[20px] font-extrabold leading-[1.25]">
                            {page.title}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </V4SiteFrame>
  );
}
