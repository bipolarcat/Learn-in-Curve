import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  backfillMistakesDeckIfEmpty,
  settleMistakesDeckWork,
} from "../src/lib/v4/practice-deck-guard.ts";
import {
  advanceDeckQueue,
  deckCardKey,
  deckDueLine,
  moreInThisSession,
} from "../src/lib/v4/deck-session.ts";
import {
  buildV4PracticeModel,
  mockListStatus,
} from "../src/lib/v4/practice-model.ts";

function assertNoPerLoRows(model) {
  assert.equal("quizLos" in model, false);
  assert.equal("recallLos" in model, false);
  for (const value of Object.values(model)) {
    if (!Array.isArray(value)) continue;
    for (const item of value) {
      if (item && typeof item === "object") {
        assert.equal("loNumber" in item, false);
      }
    }
  }
}

test("practice loader model returns mocks and the deck, with no per-LO rows", () => {
  const pmq = buildV4PracticeModel({
    course: "pmq",
    tier: "starter",
    dueCount: 2,
    questions: [],
  });
  assertNoPerLoRows(pmq);
  assert.equal(pmq.dueCount, 2);
  assert.equal(pmq.mocks.length, 4);
  assert.equal(pmq.mocks[0].status, "Not started");
  assert.equal(
    mockListStatus({
      started: true,
      inProgress: false,
      timedOut: false,
      score: 42,
      maxScore: 88,
    }),
    "Finished · 42/88",
  );
  assert.equal(pmq.starterCapped, true);
  assert.equal(pmq.starterLockHref, "/courses/pmq-in-5-days/pricing");
  assert.equal(
    pmq.mocks.every((row) => row.label.startsWith("Mock exam")),
    true,
  );

  const pfq = buildV4PracticeModel({
    course: "pfq",
    tier: "pro",
    dueCount: 0,
    questions: [{ id: "q1" }],
  });
  assertNoPerLoRows(pfq);
  assert.equal(pfq.mocks.length, 3);
  assert.equal(pfq.questions.length, 1);
  assert.equal(pfq.starterCapped, false);
  assert.equal(pfq.starterLockHref, null);
  assert.equal(
    pfq.mocks.every((row) => row.locked === false),
    true,
  );
});

test("practice loader returns that model and does not build per-LO rows", () => {
  const loader = readFileSync(
    new URL("../src/lib/v4/load-practice.ts", import.meta.url),
    "utf8",
  );
  assert.match(loader, /return buildV4PracticeModel\(/);
  assert.equal(loader.includes("quizLos"), false);
  assert.equal(loader.includes("recallLos"), false);
  assert.equal(loader.includes("v4LoHref"), false);
  assert.match(loader, /backfillMistakesDeckIfEmpty\(/);
  assert.match(loader, /syncMistakesDeck\(/);
  assert.equal(loader.includes("revalidatePath"), false);
  assert.equal(loader.includes("refreshLearnerMistakesDeck"), false);
});

test("practice cold skeleton is the deck and mocks shape, not the word Loading", () => {
  const skeleton = readFileSync(
    new URL("../src/components/v4/V4Skeleton.tsx", import.meta.url),
    "utf8",
  );
  const start = skeleton.indexOf("export function V4PracticeSkeleton");
  const end = skeleton.indexOf("export function V4ListSkeleton");
  assert.ok(start > -1 && end > start);
  const body = skeleton.slice(start, end);
  assert.equal(body.includes("Loading"), false);
  assert.match(body, /aria-busy="true"/);
  const loading = readFileSync(
    new URL("../src/app/(site)/dashboard/practice/loading.tsx", import.meta.url),
    "utf8",
  );
  assert.match(loading, /V4PracticeSkeleton/);
});

test("quiz, mock and deck retry refresh the deck and revalidate Practice", () => {
  const refresh = readFileSync(
    new URL("../src/lib/v4/refresh-practice-deck.ts", import.meta.url),
    "utf8",
  );
  assert.match(refresh, /revalidatePath\(V4_PRACTICE_HREF\)/);
  assert.match(refresh, /settleMistakesDeckWork\(/);
  assert.match(refresh, /syncMistakesDeck\(/);
  assert.match(refresh, /if \(!flags\.v4App\) return/);
  assert.match(refresh, /v4AppPossiblyOn\(/);
  const guard = readFileSync(
    new URL("../src/lib/v4/practice-deck-guard.ts", import.meta.url),
    "utf8",
  );
  assert.match(guard, /try \{/);
  assert.match(guard, /console\.error\("mistakes deck refresh failed:"/);

  const deckActions = readFileSync(
    new URL("../src/lib/v4/mistakes-deck-actions.ts", import.meta.url),
    "utf8",
  );
  assert.match(deckActions, /revalidateV4PracticeSurfaces\(\)/);

  for (const file of [
    "../src/lib/pmq/actions.ts",
    "../src/lib/pmq/mock-actions.ts",
    "../src/lib/pfq/actions.ts",
    "../src/lib/pfq/practice-actions.ts",
  ]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(source, /refreshLearnerMistakesDeck\(/);
  }
});

test("a throwing deck sync still resolves", async () => {
  const logged = [];
  const original = console.error;
  console.error = (...args) => {
    logged.push(args.map(String).join(" "));
  };
  try {
    await settleMistakesDeckWork(async () => {
      throw new Error("deck down");
    });
  } finally {
    console.error = original;
  }
  assert.equal(logged.length, 1);
  assert.match(logged[0], /mistakes deck refresh failed/);
  assert.match(logged[0], /deck down/);
});

test("no rows: sync once, rows exist: no sync", async () => {
  let syncs = 0;
  const sync = async () => {
    syncs += 1;
  };
  assert.equal(
    await backfillMistakesDeckIfEmpty({ rowCount: 0, sync }),
    true,
  );
  assert.equal(syncs, 1);
  assert.equal(
    await backfillMistakesDeckIfEmpty({ rowCount: 3, sync }),
    false,
  );
  assert.equal(syncs, 1);
  assert.equal(
    await backfillMistakesDeckIfEmpty({ rowCount: null, sync }),
    false,
  );
  assert.equal(syncs, 1);

  const logged = [];
  const original = console.error;
  console.error = (...args) => {
    logged.push(args.map(String).join(" "));
  };
  try {
    assert.equal(
      await backfillMistakesDeckIfEmpty({
        rowCount: 0,
        sync: async () => {
          throw new Error("backfill down");
        },
      }),
      true,
    );
  } finally {
    console.error = original;
  }
  assert.match(logged.join("\n"), /mistakes deck backfill failed/);
});

test("practice screen lists Mistakes then Mocks, not quiz or recall by LO", () => {
  const view = readFileSync(
    new URL("../src/components/v4/practice/V4PracticeView.tsx", import.meta.url),
    "utf8",
  );
  assert.equal(view.includes("Quiz by LO"), false);
  assert.equal(view.includes("Recall"), false);
  assert.match(
    view,
    /Your Mistakes deck and full mocks\. Practice for each LO is inside the Course\./,
  );
  const mistakes = view.indexOf("Mistakes deck");
  const mocks = view.indexOf("Mocks");
  assert.ok(mistakes > -1 && mocks > mistakes);
});

test("moving to the next mistakes card starts unanswered and the due line stays in step", () => {
  const view = readFileSync(
    new URL("../src/components/v4/practice/V4PracticeView.tsx", import.meta.url),
    "utf8",
  );
  assert.match(view, /key=\{deckCardKey\(current\)\}/);
  assert.match(view, /takeFocus=\{moveFocus\}/);
  assert.match(view, /advanceDeckQueue/);
  assert.match(view, /deckDueLine\(/);
  assert.match(view, /statusRef\.current\?\.focus\(\)/);

  const card = readFileSync(
    new URL("../src/components/v4/practice/DeckRetryCard.tsx", import.meta.url),
    "utf8",
  );
  assert.match(card, /questionRef\.current\?\.focus\(\)/);
  assert.match(card, /tabIndex=\{-1\}/);

  const pocket = readFileSync(
    new URL("../src/components/v4/pocket/PocketSession.tsx", import.meta.url),
    "utf8",
  );
  const nextAt = pocket.indexOf("function next()");
  const nextFn = pocket.slice(
    nextAt,
    pocket.indexOf('if (phase === "results"', nextAt),
  );
  assert.match(nextFn, /setChoice\(""\)/);
  assert.match(nextFn, /setChecked\(false\)/);
  assert.match(nextFn, /setMark\(null\)/);
  assert.equal(pocket.includes("DeckRetryCard"), false);

  const first = {
    kind: "pmq",
    id: "mc-1",
    questionType: "multiple_choice",
    prompt: "First",
    options: ["A", "B"],
  };
  const second = {
    kind: "pmq",
    id: "mc-2",
    questionType: "multiple_choice",
    prompt: "Second",
    options: ["A", "B"],
  };
  const third = {
    kind: "pmq",
    id: "gap-3",
    questionType: "select_from_list",
    prompt: "Pick __(a)__",
    options: { a: ["one", "two"] },
  };

  let queue = [first, second, third];
  assert.equal(deckCardKey(queue[0]), "pmq:mc-1");
  assert.equal(moreInThisSession(queue.length), 2);
  assert.equal(deckDueLine({ queueLength: queue.length, dueCount: 3 }), "3 due now.");

  queue = advanceDeckQueue(queue);
  assert.equal(queue[0].id, "mc-2");
  assert.notEqual(deckCardKey(first), deckCardKey(queue[0]));
  assert.equal(moreInThisSession(queue.length), 1);
  assert.equal(deckDueLine({ queueLength: queue.length, dueCount: 2 }), "2 due now.");

  queue = advanceDeckQueue(queue);
  assert.equal(queue[0].questionType, "select_from_list");
  assert.equal(deckCardKey(queue[0]), "pmq:gap-3");
  assert.equal(moreInThisSession(queue.length), null);
  assert.equal(deckDueLine({ queueLength: queue.length, dueCount: 1 }), "1 due now.");

  queue = advanceDeckQueue(queue);
  assert.equal(queue.length, 0);
  const stale = deckDueLine({ queueLength: 0, dueCount: 1 });
  assert.equal(stale.includes("1 due now"), false);
  assert.equal(
    stale,
    "0 due now. Cards missed in this session come back on their next due date.",
  );
  assert.equal(
    deckDueLine({ queueLength: 0, dueCount: 0 }),
    "Nothing due. Missed quiz and mock questions land here.",
  );
});
