/**
 * LIC-260: Sly, About, sign-in and legal/contact stay behind v4_site.
 * Flag-off pages keep their existing components. No prices, no Sly Solo
 * on the new pages. Legal wording is the markdown file.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { parseLegalDocument } from "../src/lib/v4/legal-doc.ts";
import { slyDemoCard } from "../src/lib/v4/sly-demo-card.ts";

const root = new URL("..", import.meta.url);

function read(path) {
  return readFileSync(new URL(path, root), "utf8");
}

const newFiles = [
  "src/components/v4-site/V4Sly.tsx",
  "src/components/v4-site/V4About.tsx",
  "src/components/v4-site/V4AuthSplit.tsx",
  "src/components/v4-site/V4Legal.tsx",
  "src/lib/v4/legal-doc.ts",
  "src/lib/v4/sly-demo-card.ts",
].map(read);

test("legal split keeps the policy body and the last-updated line", () => {
  const terms = read("legal/TERMS_OF_SERVICE.md");
  const doc = parseLegalDocument(terms);
  assert.equal(doc.title, "Terms of Service - Learn in Curve");
  assert.equal(doc.updated, "4 December 2026");
  assert.match(doc.body, /1\. Acceptance/);
  assert.doesNotMatch(doc.body, /^# /m);
  assert.doesNotMatch(doc.body, /^\*?Last updated:/m);
  assert.match(doc.body, /update the "Last updated" date/);
  const acceptance = doc.sections.find((section) => section.label.startsWith("1."));
  assert.ok(acceptance);
  assert.equal(acceptance.depth, 2);
});

test("sly demo card is a real question and hides the answer", () => {
  const card = slyDemoCard();
  assert.ok(card);
  assert.ok(card.prompt.length > 20);
  assert.ok(card.options.length >= 2);
  assert.equal("correct_answer" in card, false);
  assert.equal("explanation" in card, false);
});

test("new v4 pages have no price, no Sly Solo, and no em dash", () => {
  for (const source of newFiles) {
    assert.equal(source.includes("\u2014"), false);
    assert.equal(source.includes("\u2013"), false);
    assert.doesNotMatch(source, /£\d/);
    assert.doesNotMatch(source, /Sly Solo/);
  }
  const sly = read("src/components/v4-site/V4Sly.tsx");
  assert.match(sly, /Ask 3 questions free/);
  assert.match(sly, /href="#chat"/);
  assert.match(sly, /SlyTutorWindow/);
  assert.match(sly, /isSignedIn/);
  assert.doesNotMatch(sly, /\/#sly/);
  assert.match(sly, /slyDemoCard/);
  const page = read("src/app/(site)/sly/page.tsx");
  assert.match(page, /isSignedIn=\{Boolean\(user\)\}/);
  const auth = read("src/components/AuthEmailMethods.tsx");
  assert.match(auth, /autoFocus=\{index === 0\}/);
  assert.match(auth, /placeholder="123456"\s+autoFocus/);
});

test("flag off still renders the existing pages", () => {
  const sly = read("src/app/(site)/sly/page.tsx");
  const about = read("src/app/(site)/about/page.tsx");
  const signIn = read("src/app/(site)/auth/sign-in/page.tsx");
  const signUp = read("src/app/(site)/auth/sign-up/page.tsx");
  const terms = read("src/app/(site)/terms/page.tsx");
  const contact = read("src/app/(site)/contact/page.tsx");
  const form = read("src/app/(site)/contact/ContactForm.tsx");
  assert.match(sly, /visual skeleton/);
  assert.match(sly, /flags\.v4Site/);
  assert.match(about, /about-hero-title/);
  assert.match(signIn, /<AuthDeskPanel/);
  assert.match(signUp, /if \(user\) redirect\(nextPath\)/);
  assert.match(terms, /<LegalPage content=\{content\} \/>/);
  assert.match(contact, /hello@learnincurve\.com/);
  assert.match(form, /\/api\/contact/);
  assert.equal(form.split('fetch("/api/contact"').length, 2);
});
