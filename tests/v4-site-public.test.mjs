/**
 * LIC-258: v4 public plans, courses, Mock Me and free mocks.
 * Prices and feature sentences stay in the plan config. Checkout and scoring
 * functions are not redefined on these pages.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  advertisedFeatureLine,
  freeMockHeadline,
  freeMockSupportLine,
} from "../src/lib/v4/site-copy.ts";

const root = new URL("..", import.meta.url);

function read(path) {
  return readFileSync(new URL(path, root), "utf8");
}

const plans = read("src/components/v4-site/V4Plans.tsx");
const courses = read("src/components/v4-site/V4Courses.tsx");
const mockMe = read("src/components/v4-site/V4MockMe.tsx");
const freeMock = read("src/components/v4-site/V4FreeMockChrome.tsx");
const question = read("src/components/v4-site/V4FreeMockQuestion.tsx");
const client = read("src/components/free-mock/FreeMockExamClient.tsx");
const links = read("src/components/v4-site/links.ts");

const newFiles = [plans, courses, mockMe, freeMock, question, read("src/lib/v4/site-copy.ts")];

test("feature lines keep the plan value and label", () => {
  assert.equal(
    advertisedFeatureLine({
      value: "240",
      label: "Practice questions",
    }),
    "240 Practice questions",
  );
  assert.equal(
    advertisedFeatureLine({
      label: "Sly, the AI tutor",
    }),
    "Sly, the AI tutor",
  );
});

test("free mock headline and support use the exam count", () => {
  assert.deepEqual(freeMockHeadline({ examId: "apm-pmq", mark: "PMQ" }), {
    lead: "Free APM PMQ",
    accent: "mock exam",
  });
  assert.deepEqual(freeMockHeadline({ examId: "pmp", mark: "PMP" }), {
    lead: "Free PMI PMP",
    accent: "mock exam",
  });
  const support = freeMockSupportLine({
    examId: "apm-pmq",
    mark: "PMQ",
    questionCount: 15,
    breakdownNoun: "learning objective",
  });
  assert.match(support, /^15 questions in the real PMQ styles/);
  assert.equal(
    freeMockSupportLine({
      examId: "apm-pfq",
      mark: "PFQ",
      questionCount: 10,
      breakdownNoun: "learning objective",
    }),
    "10 questions in the real PFQ styles. Finish to see your score by learning objective.",
  );
});

test("v4 plans do not type a price or a checkout action", () => {
  assert.doesNotMatch(plans, /£\d/);
  assert.doesNotMatch(plans, /createAiTutorCheckout|createAiProCheckout|createPfqCheckout/);
  assert.match(plans, /formatGbp/);
  assert.match(plans, /advertisedFeatureLine/);
  assert.match(plans, /PmqProCheckoutButton/);
  assert.match(plans, /PmqAiProCheckoutButton/);
  assert.match(plans, /PfqCheckoutButton/);
  assert.doesNotMatch(plans, /Sly Solo/);
});

test("v4 pages do not hardcode question counts or em dashes", () => {
  assert.doesNotMatch(mockMe, /15 questions|10 questions/);
  assert.match(mockMe, /exam\.questionCount/);
  for (const source of newFiles) {
    assert.equal(source.includes("\u2014"), false);
    assert.equal(source.includes("\u2013"), false);
  }
});

test("pricing nav opens PMQ plans, and scoring stays in the free mock client", () => {
  assert.match(links, /pricing: "\/courses\/pmq-in-5-days\/pricing"/);
  assert.match(client, /isQuestionCorrect/);
  assert.match(client, /submitFreeMockLead/);
  assert.match(client, /config\.disclaimer/);
  assert.match(client, /appearance === "v4"/);
});

test("flag-off pages still render the existing catalogues", () => {
  const pricing = read("src/app/courses/pmq-in-5-days/pricing/page.tsx");
  const pfq = read("src/app/courses/pfq-in-2-days/pricing/page.tsx");
  const coursePage = read("src/app/courses/page.tsx");
  const hub = read("src/app/(site)/mock-me/page.tsx");
  assert.match(pricing, /<PmqPlanCards/);
  assert.match(pfq, /<PfqPlanCards/);
  assert.match(coursePage, /<CoursesCatalog/);
  assert.match(hub, /<MockMeExamCard/);
  assert.match(pricing, /flags\.v4Site/);
});
