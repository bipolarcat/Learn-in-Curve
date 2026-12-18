/**
 * LIC-259: v4 Library index and articles.
 * Flag off keeps the cream Shelf. Meta and schema stay on the article page.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  V4_LIBRARY_FILTERS,
  V4_LIBRARY_INTRO,
  V4_LIBRARY_MOCK_BUTTON,
  V4_LIBRARY_MOCK_TITLE,
  formatLibraryUpdated,
  libraryMatchesQuery,
  libraryMockAsideCopy,
  libraryReadLabel,
  libraryReadMinutes,
  v4LibraryCardMark,
  v4LibraryCategoryLabel,
  v4LibraryTile,
} from "../src/lib/v4/library-site.ts";

const root = new URL("..", import.meta.url);

function read(path) {
  return readFileSync(new URL(path, root), "utf8");
}

const index = read("src/components/v4-site/V4Library.tsx");
const article = read("src/components/v4-site/V4LibraryArticle.tsx");
const helpers = read("src/lib/v4/library-site.ts");
const hubPage = read("src/app/(site)/library/page.tsx");
const slugPage = read("src/app/(site)/library/[slug]/page.tsx");

test("category pills use the design labels", () => {
  assert.deepEqual(
    V4_LIBRARY_FILTERS.map((item) => item.label),
    ["All", "Exam guides", "Comparisons", "Syllabus topics"],
  );
  assert.equal(v4LibraryCategoryLabel("exam-prep"), "Exam guides");
  assert.equal(v4LibraryCategoryLabel("choosing"), "Comparisons");
  assert.equal(v4LibraryCategoryLabel("syllabus"), "Syllabus topics");
  assert.match(V4_LIBRARY_INTRO, /Plain-English guides to the APM PMQ/);
});

test("card marks do not invent a pass rate", () => {
  assert.equal(
    v4LibraryCardMark({ slug: "apm-pmq-pass-mark", group: "exam-prep" }),
    "?",
  );
  assert.equal(
    v4LibraryCardMark({ slug: "apm-pmq-exam-format", group: "exam-prep" }),
    "PMQ",
  );
  assert.equal(
    v4LibraryCardMark({ slug: "apm-pmq-vs-pfq", group: "choosing" }),
    "vs",
  );
  assert.equal(
    v4LibraryCardMark({
      slug: "apm-pmq-governance",
      group: "syllabus",
      loNumber: 2,
    }),
    "LO2",
  );
  assert.equal(v4LibraryTile(0), 0);
  assert.equal(v4LibraryTile(3), 0);
  assert.equal(v4LibraryTile(4), 1);
  for (const source of [index, article, helpers]) {
    assert.equal(source.includes("55%"), false);
    assert.equal(source.includes("\u2014"), false);
    assert.equal(source.includes("\u2013"), false);
  }
});

test("read time and search use the article's own words", () => {
  assert.equal(libraryReadMinutes(["one two three"]), 1);
  assert.equal(libraryReadLabel(1), "1 minute read");
  assert.equal(libraryReadLabel(4), "4 minute read");
  const words = Array.from({ length: 400 }, () => "mark").join(" ");
  assert.equal(libraryReadMinutes([words]), 2);
  assert.equal(formatLibraryUpdated("2026-08-08"), "August 2026");
  assert.equal(
    libraryMatchesQuery(
      {
        title: "APM PMQ governance",
        answerFirst: "Who decides.",
        group: "syllabus",
      },
      "syllabus",
    ),
    true,
  );
  assert.equal(
    libraryMatchesQuery(
      {
        title: "APM PMQ governance",
        answerFirst: "Who decides.",
        group: "syllabus",
      },
      "prince2",
    ),
    false,
  );
  assert.match(libraryMockAsideCopy(15), /^15 free questions/);
});

test("flag off still renders the cream library, and schema stays", () => {
  assert.match(hubPage, /<LibraryHub/);
  assert.match(hubPage, /flags\.v4Site/);
  assert.match(slugPage, /<LibraryArticle/);
  assert.match(slugPage, /<V4LibraryArticle/);
  assert.match(article, /buildLibraryJsonLd/);
  assert.match(article, /LIBRARY_HUB_APM_DISCLAIMER/);
  assert.match(article, /Frequently asked questions/);
  assert.match(article, /library-sources-heading/);
  assert.match(article, /Read next/);
  assert.match(article, /rel="author"/);
  assert.match(index, /Search guides/);
  assert.match(index, /Library\s*\n\s*<V4SquiggleUnderline/);
  assert.equal(V4_LIBRARY_MOCK_TITLE, "Where would you score today?");
  assert.equal(V4_LIBRARY_MOCK_BUTTON, "Take the free mock");
  assert.match(article, /V4_LIBRARY_MOCK_TITLE/);
  assert.match(article, /V4_LIBRARY_MOCK_BUTTON/);
});
