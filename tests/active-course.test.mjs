import assert from "node:assert/strict";
import test from "node:test";
import {
  courseSlugFromPathname,
  displayActiveCourseSlug,
  resolveActiveCourseSlug,
  switcherLabel,
} from "../src/lib/v4/active-course.ts";

const PMQ = "pmq-in-5-days";
const PFQ = "pfq-in-2-days";
const owned = [
  { slug: PMQ, title: "PMQ in 5 Days" },
  { slug: PFQ, title: "PFQ in 2 Days" },
];

test("courseSlugFromPathname maps PMQ and PFQ lesson paths", () => {
  assert.equal(courseSlugFromPathname(`/courses/${PMQ}/lo/1`), PMQ);
  assert.equal(courseSlugFromPathname(`/courses/${PMQ}`), PMQ);
  assert.equal(courseSlugFromPathname(`/courses/${PFQ}/learn/3`), PFQ);
  assert.equal(courseSlugFromPathname(`/courses/${PFQ}/mock/abc`), PFQ);
  assert.equal(courseSlugFromPathname("/dashboard"), null);
  assert.equal(courseSlugFromPathname("/dashboard/course"), null);
});

test("resolveActiveCourseSlug prefers cookie when owned", () => {
  assert.equal(resolveActiveCourseSlug(owned, PFQ), PFQ);
  assert.equal(resolveActiveCourseSlug(owned, PMQ), PMQ);
  assert.equal(resolveActiveCourseSlug(owned, "nope"), PMQ);
});

test("resolveActiveCourseSlug prefers the page path over a stale cookie", () => {
  assert.equal(resolveActiveCourseSlug(owned, PFQ, PMQ), PMQ);
  assert.equal(resolveActiveCourseSlug(owned, PMQ, PFQ), PFQ);
});

test("switcher label follows the lesson path over a stale server slug", () => {
  assert.equal(
    displayActiveCourseSlug(owned, PFQ, `/courses/${PMQ}/lo/6`),
    PMQ,
  );
  assert.equal(
    switcherLabel(owned, PFQ, `/courses/${PMQ}/lo/6`),
    "PMQ in 5 Days",
  );
  assert.equal(
    switcherLabel(owned, PMQ, `/courses/${PFQ}/learn/1`),
    "PFQ in 2 Days",
  );
  assert.equal(switcherLabel(owned, PFQ, "/dashboard"), "PFQ in 2 Days");
});
