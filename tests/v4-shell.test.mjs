import assert from "node:assert/strict";
import test from "node:test";
import { getDisplayFullName } from "../src/lib/user-display.ts";
import {
  buildV4Palette,
  filterV4Palette,
  v4CourseKind,
} from "../src/lib/v4/command-palette.ts";
import { slyComposerChips } from "../src/lib/v4/composer-chips.ts";
import {
  parseSidebarCollapsed,
  sidebarCookieValue,
} from "../src/lib/v4/sidebar-pref.ts";
import { PFQ_SLUG } from "../src/lib/pfq/constants.ts";
import { v4PrefetchHrefOnTabChange } from "../src/lib/v4/tab-prefetch.ts";

test("sidebar cookie remembers collapsed", () => {
  assert.equal(parseSidebarCollapsed(undefined), false);
  assert.equal(parseSidebarCollapsed("expanded"), false);
  assert.equal(parseSidebarCollapsed("collapsed"), true);
  assert.equal(sidebarCookieValue(true), "collapsed");
  assert.equal(sidebarCookieValue(false), "expanded");
});

test("display name joins first and last", () => {
  assert.equal(
    getDisplayFullName({ profileFirstName: "Sam", profileLastName: "Lee" }),
    "Sam Lee",
  );
  assert.equal(getDisplayFullName({}), "You");
});

test("composer chips use short plan labels", () => {
  const chips = slyComposerChips(
    [
      {
        rule: "retries_due",
        title: "3 retries due",
        minutes: 8,
        href: "/dashboard/practice",
        loNumber: null,
      },
      {
        rule: "weakest_lo",
        title: "Work on LO 22",
        minutes: 10,
        href: "/lo/22",
        loNumber: 22,
      },
      {
        rule: "mock",
        title: "Sit a mock exam",
        minutes: 20,
        href: "/mock",
        loNumber: null,
      },
      {
        rule: "unlock",
        title: "Unlock your full plan",
        minutes: 0,
        href: "/pricing",
        loNumber: null,
      },
      {
        rule: "next_on_pace",
        title: "Next on your plan",
        minutes: 10,
        href: "/pricing",
        loNumber: null,
        blurred: true,
      },
    ],
    { course: "pmq", daysUntilExam: 5 },
  );
  assert.deepEqual(
    chips.map((chip) => chip.label),
    ["Retry 3 misses", "Practise LO 22", "Sit a mock"],
  );
  assert.equal(chips.length <= 4, true);

  const later = slyComposerChips(
    [
      {
        rule: "mock",
        title: "Sit a mock exam",
        minutes: 20,
        href: "/mock",
        loNumber: null,
      },
    ],
    { course: "pmq", daysUntilExam: 8 },
  );
  assert.deepEqual(
    later.map((chip) => chip.label),
    ["Mock in 8 days"],
  );
});

test("leaving a v4 tab prefetches that tab once", () => {
  assert.equal(
    v4PrefetchHrefOnTabChange(null, "/dashboard/practice"),
    null,
  );
  assert.equal(
    v4PrefetchHrefOnTabChange("/dashboard/practice", "/dashboard/course"),
    "/dashboard/practice",
  );
  assert.equal(
    v4PrefetchHrefOnTabChange("/dashboard/you", "/dashboard/practice"),
    "/dashboard/you",
  );
  assert.equal(
    v4PrefetchHrefOnTabChange("/dashboard/sly", "/dashboard"),
    "/dashboard/sly",
  );
  assert.equal(
    v4PrefetchHrefOnTabChange(
      "/courses/pmq-in-5-days/lo/3",
      "/dashboard/practice",
    ),
    "/dashboard/course",
  );
  assert.equal(
    v4PrefetchHrefOnTabChange(
      "/dashboard/course",
      "/courses/pfq-in-2-days/learn/1",
    ),
    null,
  );
  assert.equal(
    v4PrefetchHrefOnTabChange("/dashboard/pocket", "/dashboard"),
    null,
  );
  assert.equal(
    v4PrefetchHrefOnTabChange("/dashboard/you/edit", "/dashboard/you"),
    null,
  );
  assert.equal(
    v4PrefetchHrefOnTabChange("/dashboard/practice", "/pricing"),
    null,
  );
});

test("command palette can jump to any LO, a tab, or Ask Sly", () => {
  assert.equal(v4CourseKind(PFQ_SLUG), "pfq");
  assert.equal(v4CourseKind("pmq-in-5-days"), "pmq");

  const pmq = buildV4Palette("pmq");
  assert.ok(pmq.some((item) => item.label === "Ask Sly"));
  assert.ok(pmq.some((item) => item.label === "Practice"));
  assert.ok(pmq.some((item) => item.href === "/dashboard/pocket"));
  const los = pmq.filter((item) => item.group === "lo");
  assert.equal(los.length, 24);
  const lo22 = filterV4Palette(pmq, "budget");
  assert.ok(lo22.some((item) => item.label.startsWith("LO 22:")));

  const pfq = buildV4Palette("pfq");
  assert.equal(pfq.filter((item) => item.group === "lo").length, 10);
});
