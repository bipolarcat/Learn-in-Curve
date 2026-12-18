import assert from "node:assert/strict";
import test from "node:test";
import { pmqLoQueryIncludes } from "../src/lib/pmq/lo-number.ts";
import {
  SLY_DOCK_WIDTH_PX,
  SLY_PAGE_HELP_QUESTION_TYPES,
  formatLearnerAnswer,
  guardWhyWrongModelText,
  pageHelpInstruction,
  parsePageHelp,
  pickWhyWrongFollowUp,
  singleSubOutcome,
  showSlyPageHelp,
  slyContextChip,
  slyPageHelpKickoff,
  slyPhoneCloseScroll,
  whyWrongSupportsQuestionType,
} from "../src/lib/sly/page-help.ts";

const base = {
  v4Sly: true,
  tier: "ai_pro",
  slyEntitled: true,
  trial: false,
  inTimedMock: false,
};

test("page help is AI Pro, trial, or an existing Sly entitlement", () => {
  assert.equal(showSlyPageHelp(base), true);
  assert.equal(
    showSlyPageHelp({ ...base, tier: "pro", slyEntitled: false }),
    false,
  );
  assert.equal(
    showSlyPageHelp({
      ...base,
      tier: "pro",
      slyEntitled: false,
      trial: true,
    }),
    true,
  );
  assert.equal(
    showSlyPageHelp({
      ...base,
      tier: "starter",
      slyEntitled: false,
      trial: true,
    }),
    false,
  );
  assert.equal(
    showSlyPageHelp({ ...base, tier: "starter", slyEntitled: true }),
    true,
  );
  assert.equal(showSlyPageHelp({ ...base, v4Sly: false }), false);
  assert.equal(showSlyPageHelp({ ...base, inTimedMock: true }), false);
});

test("context chip names the LO, stage, and question", () => {
  assert.equal(
    slyContextChip({
      loNumber: 4,
      stageLabel: "Drill",
      detail: "Question 3",
    }),
    "LO 4 · Drill · Question 3",
  );
  assert.equal(
    slyContextChip({ loNumber: 2, stageLabel: "Learn", detail: "2a" }),
    "LO 2 · Learn · 2a",
  );
  assert.equal(
    slyContextChip({ loNumber: 7, stageLabel: "Polish" }),
    "LO 7 · Polish",
  );
});

test("why was I wrong covers every PMQ and PFQ question type", () => {
  for (const type of SLY_PAGE_HELP_QUESTION_TYPES) {
    assert.equal(whyWrongSupportsQuestionType(type), true);
    const page = parsePageHelp({
      task: "why_wrong",
      courseKey: type === "single" || type === "multi_select" ? "pfq" : "pmq",
      stage: "practice",
      stageLabel: "Drill",
      loNumber: 5,
      questionId: "q-1",
      questionLabel: "Question 1",
      questionType: type,
      learnerAnswer: "B",
    });
    assert.ok(page);
    const text = pageHelpInstruction({
      page,
      questionPrompt: "What is a risk?",
      explanation: "A risk is an uncertain event.",
    });
    assert.match(text, new RegExp(`Question type: ${type}`));
    assert.match(text, /Learner answer: B/);
    assert.match(text, /exactly one follow-up/);
    assert.match(text, /Do not give the follow-up answer/);
    assert.equal(slyPageHelpKickoff("why_wrong"), "Why was I wrong?");
  }
});

test("ask and test the traps name the slide or the trap stage", () => {
  const ask = parsePageHelp({
    task: "ask",
    courseKey: "pmq",
    stage: "learn",
    stageLabel: "Learn",
    loNumber: 3,
    slideId: "3b",
    questionLabel: "3b",
  });
  assert.equal(slyPageHelpKickoff("ask"), "Ask Sly");
  assert.match(pageHelpInstruction({ page: ask }), /Slide: 3b/);
  assert.match(pageHelpInstruction({ page: ask }), /this slide/);

  const traps = parsePageHelp({
    task: "test_traps",
    courseKey: "pmq",
    stage: "apply",
    stageLabel: "Polish",
    loNumber: 3,
  });
  assert.equal(slyPageHelpKickoff("test_traps"), "Test the traps");
  assert.match(pageHelpInstruction({ page: traps }), /One trap only/);
  assert.match(pageHelpInstruction({ page: traps }), /Stage: Polish/);
});

test("PFQ page task stays on that question", () => {
  const page = parsePageHelp({
    task: "why_wrong",
    courseKey: "pfq",
    stage: "drill",
    stageLabel: "Drill",
    loNumber: 8,
    questionId: "pfq-1",
    questionType: "multi_select",
    learnerAnswer: "a, c",
  });
  const text = pageHelpInstruction({
    page,
    explanation: "Both owners sign the charter.",
  });
  assert.match(text, /Course: PFQ/);
  assert.match(text, /only the LIC question and LIC explanation/);
  assert.match(text, /LIC explanation: Both owners sign the charter/);
});

test("phone close returns the scroll captured at open", () => {
  assert.equal(slyPhoneCloseScroll(842.4), 842);
  assert.equal(slyPhoneCloseScroll(0), 0);
  assert.equal(slyPhoneCloseScroll(-20), 0);
  assert.equal(SLY_DOCK_WIDTH_PX, 380);
});

test("why-wrong follow-up id never equals the missed question id", () => {
  const missed = "q-miss";
  const cases = [
    {
      answeredIds: ["q-done"],
      candidates: [
        { id: missed, subOutcome: "1b" },
        { id: "q-early", subOutcome: "1a" },
        { id: "q-same", subOutcome: "1b" },
      ],
      expected: "q-same",
    },
    {
      answeredIds: ["q-same"],
      candidates: [
        { id: missed, subOutcome: "1b" },
        { id: "q-same", subOutcome: "1b" },
        { id: "q-other", subOutcome: "1c" },
      ],
      expected: "q-other",
    },
    {
      answeredIds: [],
      candidates: [{ id: missed, subOutcome: "1b" }],
      expected: null,
    },
    {
      answeredIds: ["q-other"],
      candidates: [
        { id: "q-other", subOutcome: "4.10" },
        { id: missed, subOutcome: "4.10" },
      ],
      expected: null,
    },
  ];
  for (const item of cases) {
    const id = pickWhyWrongFollowUp({
      missedId: missed,
      answeredIds: item.answeredIds,
      candidates: item.candidates,
    });
    assert.equal(id, item.expected);
    assert.notEqual(id, missed);
  }
  assert.equal(singleSubOutcome("1b"), "1b");
  assert.equal(singleSubOutcome("LO1"), null);
  assert.equal(singleSubOutcome("1a, 1b"), null);
});

test("why-wrong follow-up is never a dropdown or written row, and LO 1 excludes LO 10", () => {
  const missed = "q-miss";
  const picked = pickWhyWrongFollowUp({
    missedId: missed,
    candidates: [
      { id: missed, subOutcome: "1b", questionType: "multiple_choice" },
      { id: "q-drop", subOutcome: "1b", questionType: "select_from_list" },
      { id: "q-short", subOutcome: "1b", questionType: "short_answer" },
      { id: "q-long", subOutcome: "1b", questionType: "long_answer" },
      { id: "q-ok", subOutcome: "1c", questionType: "multiple_choice" },
    ],
  });
  assert.equal(picked, "q-ok");
  assert.notEqual(picked, missed);
  const onlyBlocked = pickWhyWrongFollowUp({
    missedId: missed,
    candidates: [
      { id: missed, subOutcome: "1b", questionType: "multiple_choice" },
      { id: "q-drop", subOutcome: "1b", questionType: "select_from_list" },
      { id: "q-written", subOutcome: "1c", questionType: "short_answer" },
    ],
  });
  assert.equal(onlyBlocked, null);

  for (const label of ["LO10", "LO 10", "10a", "10a, 10b", "LO19", "19b"]) {
    assert.equal(pmqLoQueryIncludes(1, label), false, label);
  }
  for (const label of ["LO1", "LO 1", "lo1", "1", "1a", "1a, 1b", "1b"]) {
    assert.equal(pmqLoQueryIncludes(1, label), true, label);
  }
  assert.equal(pmqLoQueryIncludes(10, "LO10"), true);
  assert.equal(pmqLoQueryIncludes(10, "10a"), true);
  assert.equal(pmqLoQueryIncludes(10, "LO1"), false);
});

test("why-wrong prompt names a different question, or words when none is left", () => {
  const page = parsePageHelp({
    task: "why_wrong",
    courseKey: "pmq",
    stage: "practice",
    stageLabel: "Drill",
    loNumber: 1,
    questionId: "q-miss",
    questionType: "multiple_choice",
    learnerAnswer: "A",
    answeredIds: ["q-miss", "q-done", "q-miss"],
  });
  assert.deepEqual(page.answeredIds, ["q-miss", "q-done"]);
  const named = pageHelpInstruction({
    page,
    followUpQuestionId: "q-next",
  });
  assert.match(
    named,
    /Ask one follow-up that is a different question from the one the learner missed/,
  );
  assert.match(named, /whose id is q-next/);
  assert.match(named, /Do not give the follow-up answer/);
  assert.match(named, /do not ask this again/);
  const words = pageHelpInstruction({
    page,
    followUpQuestionId: null,
  });
  assert.match(words, /short open check question in words/);
  assert.match(words, /Do not write a question card/);
});

test("why-wrong card guard never keeps the missed question id", () => {
  const raw =
    'The gap is extended versus linear.\n{"card":"question","question_id":"q-miss"}';
  const swapped = guardWhyWrongModelText(raw, {
    missedId: "q-miss",
    followUpId: "q-next",
    blockedIds: ["q-done"],
  });
  assert.match(swapped, /"question_id":"q-next"/);
  assert.equal(swapped.includes("q-miss"), false);
  const dropped = guardWhyWrongModelText(raw, {
    missedId: "q-miss",
    followUpId: null,
  });
  assert.equal(dropped.includes("question_id"), false);
  assert.match(dropped, /extended versus linear/);
  const refused = guardWhyWrongModelText(raw, {
    missedId: "q-miss",
    followUpId: "q-miss",
  });
  assert.equal(refused.includes("question_id"), false);
});

test("learner answers stay short and drop the answer key shape", () => {
  assert.equal(formatLearnerAnswer("  B  "), "B");
  assert.equal(
    formatLearnerAnswer({ risk: "threat", issue: "late" }),
    "risk: threat; issue: late",
  );
  assert.equal(parsePageHelp(null), null);
  assert.equal(parsePageHelp({ task: "why_wrong", courseKey: "pmq" }), null);
});
