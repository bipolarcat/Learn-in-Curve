/**
 * LIC-267: public ground, footer links, phone headlines.
 * LIC-273: free-mock star hides under 480px so it does not cover "Not timed".
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url);

function read(path) {
  return readFileSync(new URL(path, root), "utf8");
}

test("v4 public pages share the ground behind the nav", () => {
  const css = read("src/styles/v4-tokens.css");
  const design = read("DESIGN.md");
  assert.match(css, /\.site-shell:has\(\[data-v4-site\]\)/);
  assert.doesNotMatch(css, /\.site-shell:has\(\[data-v4-home\]\)/);
  assert.match(css, /background-color:\s*#fafaf7/);
  assert.match(design, /\.site-shell:has\(\[data-v4-site\]\)/);
  assert.equal(css.includes("\u2014"), false);
  assert.equal(css.includes("\u2013"), false);
});

test("v4 footer keeps every internal link from the current footer", () => {
  const current = read("src/components/SiteFooter.tsx");
  const footer = read("src/components/v4-site/V4SiteFooter.tsx");
  const links = read("src/components/v4-site/links.ts");
  const v4 = `${footer}\n${links}`;
  const hrefs = new Set();
  for (const match of current.matchAll(/href\s*(?::|=)\s*"(\/[^"]+)"/g)) {
    hrefs.add(match[1]);
  }
  assert.ok(hrefs.has("/library/apm-pmq-pass-mark"));
  assert.ok(hrefs.has("/library/apm-pmq-vs-pfq"));
  for (const href of hrefs) {
    assert.ok(v4.includes(href), href);
  }
  assert.match(footer, /APM PMQ pass mark/);
  assert.match(footer, /APM PMQ vs PFQ/);
  assert.match(footer, /How hard is the APM PMQ\?/);
  assert.match(footer, /APM PMQ exam format/);
  assert.equal(footer.includes("\u2014"), false);
  assert.equal(footer.includes("\u2013"), false);
  assert.doesNotMatch(footer, /£\d/);
});

test("free-mock star hides on phones and still hangs off the card from 480px", () => {
  const question = read("src/components/v4-site/V4FreeMockQuestion.tsx");
  const page = read("src/components/v4-site/V4FreeMockChrome.tsx");
  assert.match(question, /max-\[479px\]:hidden/);
  assert.match(
    question,
    /min-\[480px\]:-right-\[22px\] min-\[480px\]:-top-\[26px\] min-\[480px\]:w-\[52px\]/,
  );
  assert.match(question, /Not timed/);
  assert.doesNotMatch(question, /right-2 top-2/);
  assert.doesNotMatch(question, /overflow-x-hidden|overflow-x-clip/);
  assert.match(page, /max-\[479px\]:overflow-x-clip/);
  assert.equal(question.includes("\u2014"), false);
  assert.equal(question.includes("\u2013"), false);
});

test("courses and plans headlines clear the peach circle on phones", () => {
  for (const path of [
    "src/components/v4-site/V4Courses.tsx",
    "src/components/v4-site/V4Plans.tsx",
  ]) {
    const source = read(path);
    assert.match(source, /size-20/);
    assert.match(source, /lg:size-\[200px\]/);
    assert.match(source, /pr-28 lg:pr-0/);
  }
});
