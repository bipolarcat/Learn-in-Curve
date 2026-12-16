import assert from "node:assert/strict";
import test from "node:test";
import { buildSlyCoachPrompt, SLY_COACHING_RULES, SLY_GROUNDING_RULE } from "../src/lib/sly/coach-prompt.ts";
import {
  buildContextPack,
  licLoFromUnknown,
  selectLicLo,
  serializeContextPack,
} from "../src/lib/sly/context-pack.ts";
import {
  aggregateMastery,
  masteryJobShouldRun,
  writeLearnerMastery,
} from "../src/lib/sly/mastery.ts";
import {
  pfqLoNumber,
  pmqAttemptToAnswer,
  recallAttemptToAnswer,
} from "../src/lib/sly/mastery-job.ts";
import {
  parseQuestionCards,
  renderQuestionCard,
  renderQuestionCardText,
} from "../src/lib/sly/question-card.ts";

const COURSE = "11111111-1111-1111-1111-111111111111";

test("mastery bands match a hand check of 3 LOs", () => {
  // LO 1: 2 correct of 4 quiz. 50 percent. Shaky.
  // LO 2: 1 correct recall. Under 3 items. Not started, score 100.
  // LO 3: 1 correct of 3 mock. 33 percent. Weak.
  const answers = [
    { courseId: COURSE, loNumber: 1, correct: true, source: "quiz" },
    { courseId: COURSE, loNumber: 1, correct: true, source: "quiz" },
    { courseId: COURSE, loNumber: 1, correct: false, source: "quiz" },
    { courseId: COURSE, loNumber: 1, correct: false, source: "quiz" },
    { courseId: COURSE, loNumber: 2, correct: true, source: "recall" },
    { courseId: COURSE, loNumber: 3, correct: true, source: "mock" },
    { courseId: COURSE, loNumber: 3, correct: false, source: "mock" },
    { courseId: COURSE, loNumber: 3, correct: false, source: "mock" },
  ];

  const rows = aggregateMastery(answers);
  assert.equal(rows.length, 3);

  assert.deepEqual(rows[0], {
    courseId: COURSE,
    loNumber: 1,
    itemCount: 4,
    correctCount: 2,
    quizCount: 4,
    mockCount: 0,
    recallCount: 0,
    score: 50,
    band: "shaky",
  });
  assert.deepEqual(rows[1], {
    courseId: COURSE,
    loNumber: 2,
    itemCount: 1,
    correctCount: 1,
    quizCount: 0,
    mockCount: 0,
    recallCount: 1,
    score: 100,
    band: "not_started",
  });
  assert.deepEqual(rows[2], {
    courseId: COURSE,
    loNumber: 3,
    itemCount: 3,
    correctCount: 1,
    quizCount: 0,
    mockCount: 3,
    recallCount: 0,
    score: 33,
    band: "weak",
  });
});

test("strong is 75 and over, shaky stops at 74", () => {
  const strong = aggregateMastery([
    { courseId: COURSE, loNumber: 4, correct: true, source: "quiz" },
    { courseId: COURSE, loNumber: 4, correct: true, source: "quiz" },
    { courseId: COURSE, loNumber: 4, correct: true, source: "quiz" },
    { courseId: COURSE, loNumber: 4, correct: false, source: "quiz" },
  ]);
  assert.equal(strong[0].score, 75);
  assert.equal(strong[0].band, "strong");

  const shaky = aggregateMastery(
    Array.from({ length: 100 }, (_, index) => ({
      courseId: COURSE,
      loNumber: 5,
      correct: index < 74,
      source: "quiz",
    })),
  );
  assert.equal(shaky[0].score, 74);
  assert.equal(shaky[0].band, "shaky");
});

test("answer mappers skip unscored rows and count quiz, mock and recall", () => {
  assert.equal(
    pmqAttemptToAnswer({
      course_id: COURSE,
      learning_objective: "LO9",
      is_correct: null,
      context: "mock_exam",
    }),
    null,
  );
  assert.deepEqual(
    pmqAttemptToAnswer({
      course_id: COURSE,
      learning_objective: "9a, 9b",
      is_correct: false,
      context: "quiz_set_3",
    }),
    { courseId: COURSE, loNumber: 9, correct: false, source: "quiz" },
  );
  assert.equal(
    pmqAttemptToAnswer({
      course_id: COURSE,
      learning_objective: "LO2",
      is_correct: true,
      context: "mock_exam",
    })?.source,
    "mock",
  );
  assert.equal(
    recallAttemptToAnswer({
      course_id: null,
      lo_number: 2,
      outcome: "abandoned",
      wrong_turns: 0,
    }),
    null,
  );
  assert.equal(
    recallAttemptToAnswer({
      course_id: COURSE,
      lo_number: 2,
      outcome: "completed",
      wrong_turns: 2,
    })?.correct,
    false,
  );
  assert.equal(pfqLoNumber(3, "3.2"), 3);
});

test("mastery job does not run when the flag is off or the learner is not AI Pro", () => {
  assert.equal(masteryJobShouldRun(false, "ai_pro"), false);
  assert.equal(masteryJobShouldRun(true, "pro"), false);
  assert.equal(masteryJobShouldRun(true, null), false);
  assert.equal(masteryJobShouldRun(true, "ai_pro"), true);
});

test("backfill writes only learner_lo_mastery", async () => {
  const ops = [];
  const db = {
    from(table) {
      return {
        upsert(payload, options) {
          ops.push({ table, action: "upsert", payload, options });
          return Promise.resolve({ error: null });
        },
        update() {
          throw new Error("update must not be called");
        },
        delete() {
          throw new Error("delete must not be called");
        },
      };
    },
  };

  const rows = aggregateMastery([
    { courseId: COURSE, loNumber: 1, correct: true, source: "quiz" },
    { courseId: COURSE, loNumber: 1, correct: true, source: "quiz" },
    { courseId: COURSE, loNumber: 1, correct: true, source: "quiz" },
  ]);
  const written = await writeLearnerMastery(db, "user-1", rows);
  assert.equal(written, 1);
  assert.equal(ops.length, 1);
  assert.equal(ops[0].table, "learner_lo_mastery");
  assert.equal(ops[0].action, "upsert");
  assert.equal(ops[0].options.onConflict, "user_id,course_id,lo_number");
  assert.equal(ops[0].payload[0].user_id, "user-1");
  assert.equal(ops[0].payload[0].band, "strong");
  assert.deepEqual(
    Object.keys(ops[0].payload[0]).sort(),
    [
      "band",
      "computed_at",
      "correct_count",
      "course_id",
      "item_count",
      "lo_number",
      "mock_count",
      "quiz_count",
      "recall_count",
      "score",
      "user_id",
    ],
  );
});

test("context pack carries only LIC content for the LO in hand", () => {
  const library = {
    1: {
      loNumber: 1,
      title: "Life cycles",
      learningOutcomes: ["Know a linear life cycle."],
      definitions: [
        { term: "Linear life cycle", definition: "One phase finishes, then the next." },
      ],
      misconceptions: [
        { myth: "Agile means no plan", reality: "Agile still plans in slices." },
      ],
      recap: ["Pick the life cycle that fits the project."],
      examTips: ["Name the life cycle in the first sentence."],
    },
    2: {
      loNumber: 2,
      title: "Governance structures",
      learningOutcomes: ["ZXQ-LO2-ONLY outcome"],
      definitions: [
        { term: "Project board", definition: "ZXQ-LO2-ONLY the board owns the case" },
      ],
      misconceptions: [],
      recap: [],
      examTips: [],
    },
  };

  const selected = selectLicLo(library, 1);
  const raw = {
    ...selected,
    source_ref: "APM BoK 8e s1.2.1 secret cite",
    apm_learning_objective: "ZXQ-SYLLABUS-VERBATIM",
    bokExcerpt: "ZXQ-BOK-PARAGRAPH",
  };
  const lo = licLoFromUnknown(raw);
  const pack = buildContextPack({
    lo,
    mastery: { loNumber: 2, score: 10, band: "weak", itemCount: 4 },
    questionIds: ["q-lo1"],
  });
  const text = serializeContextPack(pack);

  assert.match(text, /Life cycles/);
  assert.match(text, /Linear life cycle/);
  assert.match(text, /One phase finishes/);
  assert.match(text, /q-lo1/);
  assert.doesNotMatch(text, /ZXQ-LO2-ONLY/);
  assert.doesNotMatch(text, /Governance structures/);
  assert.doesNotMatch(text, /ZXQ-SYLLABUS-VERBATIM/);
  assert.doesNotMatch(text, /ZXQ-BOK-PARAGRAPH/);
  assert.doesNotMatch(text, /BoK/);
  assert.doesNotMatch(text, /source_ref/);
  assert.equal(pack.mastery, null);
  assert.equal(pack.loNumber, 1);
});

test("coach prompt has 8 coaching rules and a separate grounding rule", () => {
  assert.equal(SLY_COACHING_RULES.length, 8);
  const pack = buildContextPack({
    lo: {
      loNumber: 1,
      title: "Life cycles",
      learningOutcomes: [],
      definitions: [],
      misconceptions: [],
      recap: [],
      examTips: [],
    },
    questionIds: ["q-1"],
  });
  const prompt = buildSlyCoachPrompt(pack);
  assert.match(prompt, /sharp, friendly study buddy/);
  assert.match(prompt, /British English/);
  for (const rule of SLY_COACHING_RULES) {
    assert.ok(prompt.includes(rule), rule);
  }
  assert.match(prompt, /Grounding rule:/);
  assert.ok(prompt.includes(SLY_GROUNDING_RULE));
  assert.match(prompt, /Life cycles/);
  assert.doesNotMatch(prompt, /ZXQ-LO2-ONLY/);
});

test("a question card renders the real bank question and drops other LOs", () => {
  const text =
    'Try this next. {"card": "question", "question_id": "q-real"}';
  const cards = parseQuestionCards(text);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].question_id, "q-real");

  const bank = {
    id: "q-real",
    loNumber: 1,
    prompt: "Which life cycle finishes one phase before the next starts?",
    options: ["Linear", "Iterative"],
    correctAnswer: "Linear is the one the model must not reveal",
  };
  const rendered = renderQuestionCard(cards[0], bank, 1);
  assert.ok(rendered);
  const shown = renderQuestionCardText(rendered);
  assert.match(shown, /Which life cycle finishes one phase/);
  assert.match(shown, /A\. Linear/);
  assert.match(shown, /B\. Iterative/);
  assert.doesNotMatch(shown, /must not reveal/);
  assert.equal(rendered.correctAnswer, undefined);

  assert.equal(renderQuestionCard(cards[0], bank, 2), null);
  assert.equal(
    renderQuestionCard(cards[0], { ...bank, id: "other" }, 1),
    null,
  );
  assert.equal(renderQuestionCard(cards[0], null, 1), null);
  assert.deepEqual(
    parseQuestionCards('{"card": "note", "question_id": "q-real"}'),
    [],
  );
});
