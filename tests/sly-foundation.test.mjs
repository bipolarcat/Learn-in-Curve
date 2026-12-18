import assert from "node:assert/strict";
import test from "node:test";
import { buildSlyCoachPrompt, SLY_COACHING_RULES, SLY_GROUNDING_RULE } from "../src/lib/sly/coach-prompt.ts";
import {
  buildContextPack,
  licLoFromUnknown,
  resolveCoachLoNumber,
  selectLicLo,
  serializeContextPack,
} from "../src/lib/sly/context-pack.ts";
import {
  aggregateMastery,
  MASTERY_REFRESH_MS,
  masteryComputedAtIsFresh,
  masteryJobShouldRun,
  writeLearnerMastery,
} from "../src/lib/sly/mastery.ts";
import {
  pfqLoNumber,
  pmqAttemptToAnswer,
  recallAttemptToAnswer,
} from "../src/lib/sly/mastery-job.ts";
import {
  createOutOfScopeStripper,
  splitOutOfScope,
  SLY_OUT_OF_SCOPE_MARK,
} from "../src/lib/sly/out-of-scope.ts";
import {
  coachReplyDelivery,
  createCoachReplyBuffer,
  loadBankQuestionForCard,
  parseQuestionCards,
  QUESTION_CARD_FALLBACK,
  renderQuestionCard,
  renderQuestionCardText,
  resolveCoachAssistantReply,
  visibleCoachChunk,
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

test("coach prompt answers a direct question before a plan", () => {
  assert.equal(SLY_COACHING_RULES.length, 11);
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
  assert.match(prompt, /120 to 200 words/);
  assert.match(prompt, /Want a question on this/);
  assert.match(prompt, /say right or wrong first/);
  assert.match(prompt, /no letter after the number/);
  assert.match(prompt, /When the LO is 12, write LO 12/);
  assert.equal(prompt.includes("for example LO 5"), false);
  assert.match(prompt, /bank question only/);
  assert.doesNotMatch(prompt, /It is easy to think that because/);
  assert.match(prompt, /right\?, isn't it\?, don't they\?/);
  assert.match(prompt, /what is true/);
  assert.match(prompt, /include a hint/);
  assert.match(prompt, /question in hand and the learner asks for its answer/);
  assert.match(prompt, /answer-first rule does not apply/);
  assert.match(prompt, /never states, lists or paraphrases/);
  assert.match(
    prompt,
    /Never say what one of the options says or describes/,
  );
  assert.match(prompt, /Do not repeat a definition from this LO/);
  assert.match(prompt, /Give it a try is not a hint/);
  assert.match(prompt, /If the question has no letters, name one wrong choice by its words/);
  assert.match(prompt, /A picnic might be rained off/);
  assert.match(
    prompt,
    /A fails because leaving the weather unchecked does nothing about the rain/,
  );
  assert.match(prompt, /That sentence is the whole hint/);
  assert.match(prompt, /do not confirm or deny that letter/);
  assert.match(prompt, /Never say pack, context or instructions/);
  assert.match(prompt, /this LO does not cover it/);
  assert.match(
    prompt,
    /Learn in Curve is independent and not endorsed by APM only when the learner asks about support, endorsement or approval/,
  );
  assert.match(
    prompt,
    /can't quote the APM Body of Knowledge or give page numbers/,
  );
  assert.match(prompt, /Give no definition/);
  assert.match(prompt, /offers a question/);
  assert.doesNotMatch(prompt, /Follow that with the idea/);
  assert.match(
    prompt,
    /Legal, financial and career advice is off-syllabus even when the topic sounds close to this LO/,
  );
  assert.match(prompt, /Do not add the independence sentence/);
  assert.match(prompt, /Do not use that sentence for a quote or a page number/);
  assert.doesNotMatch(prompt, /point at the LO/);
  assert.match(
    prompt,
    /I can't help with that one, but I can help you with LO 1, Life cycles/,
  );
  assert.match(prompt, /\[\[OFF\]\]/);
  assert.match(prompt, /No plan and no card/);
  assert.equal(prompt.includes("Speak first with a short plan"), false);
  assert.equal(
    prompt.includes("The learner attempts before you give any answer."),
    false,
  );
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

test("mastery job skips a profile under 15 minutes old and runs otherwise", () => {
  const now = Date.parse("2026-12-16T12:00:00.000Z");
  const fresh = new Date(now - MASTERY_REFRESH_MS + 1).toISOString();
  const boundary = new Date(now - MASTERY_REFRESH_MS).toISOString();
  const older = new Date(now - MASTERY_REFRESH_MS - 1).toISOString();

  assert.equal(masteryComputedAtIsFresh(null, now), false);
  assert.equal(masteryComputedAtIsFresh("", now), false);
  assert.equal(masteryComputedAtIsFresh("not-a-date", now), false);
  assert.equal(masteryComputedAtIsFresh(fresh, now), true);
  assert.equal(masteryComputedAtIsFresh(boundary, now), false);
  assert.equal(masteryComputedAtIsFresh(older, now), false);
  // A future timestamp is not "under 15 minutes old", so the job still runs.
  assert.equal(
    masteryComputedAtIsFresh(new Date(now + 1000).toISOString(), now),
    false,
  );
});

const CARD_JSON = '{"card": "question", "question_id": "q-real"}';

test("coach chat streams the bank question and never the card JSON", async () => {
  const chunks = ['{"card": "question",', ' "question_id": "q-real"}'];
  const buffer = createCoachReplyBuffer();
  const live = [];
  for (const chunk of chunks) {
    const text = visibleCoachChunk(true, buffer, chunk);
    if (text) live.push(text);
  }
  assert.deepEqual(live, []);
  assert.equal(buffer.isHolding(), true);

  const bank = {
    id: "q-real",
    loNumber: 1,
    prompt: "Which life cycle finishes one phase before the next starts?",
    options: ["Linear", "Iterative"],
    correctAnswer: "hidden",
  };
  const saved = await resolveCoachAssistantReply({
    modelText: CARD_JSON,
    courseId: COURSE,
    loNumber: 1,
    loadQuestion: async (questionId) => {
      assert.equal(questionId, "q-real");
      return bank;
    },
  });
  assert.equal(saved, renderQuestionCardText(renderQuestionCard(
    { card: "question", question_id: "q-real" },
    bank,
    1,
  )));
  assert.match(saved, /A\. Linear/);
  assert.doesNotMatch(saved, /question_id/);
  assert.doesNotMatch(saved, /\{/);
  assert.doesNotMatch(saved, /hidden/);

  // The route sends this string as the only chunk, then saves it.
  live.push(saved);
  assert.equal(live.join(""), saved);
});

test("a card id outside this course and LO is a fallback, never JSON", async () => {
  const wrongLo = await resolveCoachAssistantReply({
    modelText: CARD_JSON,
    courseId: COURSE,
    loNumber: 1,
    loadQuestion: async () => ({
      id: "q-real",
      loNumber: 2,
      prompt: "Governance structures only",
      options: ["A"],
    }),
  });
  assert.equal(wrongLo, QUESTION_CARD_FALLBACK);
  assert.doesNotMatch(wrongLo, /question_id/);
  assert.doesNotMatch(wrongLo, /\{/);

  const missing = await resolveCoachAssistantReply({
    modelText: CARD_JSON,
    courseId: COURSE,
    loNumber: 1,
    loadQuestion: async () => null,
  });
  assert.equal(missing, QUESTION_CARD_FALLBACK);

  const broken = await resolveCoachAssistantReply({
    modelText: '{"card": "question"',
    courseId: COURSE,
    loNumber: 1,
    loadQuestion: async () => {
      throw new Error("lookup should not run");
    },
  });
  assert.equal(broken, QUESTION_CARD_FALLBACK);

  const prose = await resolveCoachAssistantReply({
    modelText: "Start with the definition of a linear life cycle.",
    courseId: COURSE,
    loNumber: 1,
    loadQuestion: async () => {
      throw new Error("prose should not look up a question");
    },
  });
  assert.match(prose, /linear life cycle/);
});

test("question lookup keeps this course and LO and skips the answer", async () => {
  const selects = [];
  const filters = [];
  const client = {
    from(table) {
      assert.equal(table, "questions");
      return {
        select(columns) {
          selects.push(columns);
          return {
            eq(column, value) {
              filters.push([column, value]);
              return this;
            },
            maybeSingle: async () => ({
              data: {
                id: "q-real",
                course_id: COURSE,
                learning_objective: "LO1",
                prompt: "Which life cycle finishes one phase before the next starts?",
                options: { A: "Linear", B: "Iterative" },
                correct_answer: "must not be selected",
              },
              error: null,
            }),
          };
        },
      };
    },
  };

  const question = await loadBankQuestionForCard(client, "q-real", COURSE, 1);
  assert.equal(selects[0], "id, prompt, options, learning_objective, course_id");
  assert.doesNotMatch(selects[0], /correct/);
  assert.deepEqual(filters, [
    ["id", "q-real"],
    ["course_id", COURSE],
  ]);
  assert.equal(question.loNumber, 1);
  assert.equal(question.correctAnswer, undefined);
  assert.equal(question.options.A, "Linear");

  const otherLo = {
    from() {
      return {
        select() {
          return {
            eq() {
              return this;
            },
            maybeSingle: async () => ({
              data: {
                id: "q-real",
                course_id: COURSE,
                learning_objective: "LO9",
                prompt: "Another topic",
                options: null,
              },
              error: null,
            }),
          };
        },
      };
    },
  };
  assert.equal(await loadBankQuestionForCard(otherLo, "q-real", COURSE, 1), null);
});

test("flag off streams a card chunk unchanged", () => {
  const buffer = createCoachReplyBuffer();
  const raw = visibleCoachChunk(false, buffer, CARD_JSON);
  assert.equal(raw, CARD_JSON);
  assert.equal(buffer.isHolding(), false);

  const proseBuffer = createCoachReplyBuffer();
  const first = visibleCoachChunk(true, proseBuffer, "Try the definition. ");
  const second = visibleCoachChunk(true, proseBuffer, "Then stop.");
  assert.equal(first + second, "Try the definition. Then stop.");
  assert.equal(proseBuffer.isHolding(), false);
});

const CARD_BANK = {
  id: "q-real",
  loNumber: 1,
  prompt: "Which life cycle finishes one phase before the next starts?",
  options: ["Linear", "Iterative"],
  correctAnswer: "hidden",
};

function renderedCardText() {
  return renderQuestionCardText(
    renderQuestionCard({ card: "question", question_id: "q-real" }, CARD_BANK, 1),
  );
}

async function playCoachReply(chunks, loadQuestion) {
  const buffer = createCoachReplyBuffer();
  let streamed = "";
  for (const chunk of chunks) {
    const text = visibleCoachChunk(true, buffer, chunk);
    if (text) streamed += text;
  }
  const modelText = chunks.join("");
  const delivery = await coachReplyDelivery({
    modelText,
    streamedProse: streamed,
    courseId: COURSE,
    loNumber: 1,
    loadQuestion,
  });
  const live = streamed + delivery.events.map((event) => event.text).join("");
  return { streamed, delivery, live, holding: buffer.isHolding() };
}

test("a question card at the start, middle, end, or in a json fence is rendered, never JSON", async () => {
  const loadQuestion = async (questionId) => {
    assert.equal(questionId, "q-real");
    return CARD_BANK;
  };
  const shown = renderedCardText();

  const atStart = await playCoachReply(
    ['{"card": "question",', ' "question_id": "q-real"}'],
    loadQuestion,
  );
  assert.equal(atStart.streamed, "");
  assert.equal(atStart.holding, true);
  assert.equal(atStart.delivery.saved, shown);
  assert.equal(atStart.live, shown);
  assert.ok(atStart.delivery.events.some((event) => event.type === "card"));
  assert.doesNotMatch(atStart.live, /question_id/);
  assert.doesNotMatch(atStart.live, /\{/);
  assert.doesNotMatch(atStart.live, /hidden/);

  const inMiddle = await playCoachReply(
    ["You are starting fresh. ", CARD_JSON, " Give it a go."],
    loadQuestion,
  );
  assert.equal(inMiddle.streamed, "You are starting fresh. ");
  assert.doesNotMatch(inMiddle.streamed, /question_id/);
  assert.equal(
    inMiddle.delivery.saved,
    `You are starting fresh. ${shown} Give it a go.`,
  );
  assert.equal(inMiddle.live, inMiddle.delivery.saved);
  assert.doesNotMatch(inMiddle.live, /\{/);

  const atEnd = await playCoachReply(
    ["Start with the definition. ", CARD_JSON],
    loadQuestion,
  );
  assert.equal(atEnd.streamed, "Start with the definition. ");
  assert.equal(atEnd.delivery.saved, `Start with the definition. ${shown}`);
  assert.equal(atEnd.live, atEnd.delivery.saved);
  assert.doesNotMatch(atEnd.saved ?? atEnd.delivery.saved, /question_id/);

  const fenced = [
    "Try this.\n",
    "```json\n",
    CARD_JSON,
    "\n```\n",
    "Then stop.",
  ];
  const inFence = await playCoachReply(fenced, loadQuestion);
  assert.equal(inFence.streamed, "Try this.\n");
  assert.doesNotMatch(inFence.streamed, /```/);
  assert.doesNotMatch(inFence.streamed, /question_id/);
  assert.equal(inFence.delivery.saved, `Try this.\n${shown}\nThen stop.`);
  assert.equal(inFence.live, inFence.delivery.saved);
  assert.doesNotMatch(inFence.live, /question_id/);
  assert.doesNotMatch(inFence.live, /```/);
  assert.equal(parseQuestionCards(fenced.join("")).length, 1);
});

test("a decline mark is removed before a following card is delivered", async () => {
  const modelText = `${SLY_OUT_OF_SCOPE_MARK} Look at LO 4. ${CARD_JSON}`;
  const unmarked = splitOutOfScope(modelText);
  assert.equal(unmarked.outOfScope, true);
  assert.equal(unmarked.text.includes(SLY_OUT_OF_SCOPE_MARK), false);

  const stripper = createOutOfScopeStripper();
  const buffer = createCoachReplyBuffer();
  const visible = visibleCoachChunk(true, buffer, stripper.push(modelText));
  const streamed = visible ?? "";
  const delivery = await coachReplyDelivery({
    modelText: unmarked.text,
    streamedProse: streamed,
    courseId: COURSE,
    loNumber: 1,
    loadQuestion: async () => CARD_BANK,
  });
  const live = streamed + delivery.events.map((event) => event.text).join("");
  assert.equal(live, delivery.saved);
  assert.match(delivery.saved, /Look at LO 4/);
  assert.equal(delivery.saved.includes(SLY_OUT_OF_SCOPE_MARK), false);
  assert.equal(delivery.saved.includes("question_id"), false);
  assert.ok(delivery.events.some((event) => event.type === "card"));
});

test("an unknown question id drops the card and keeps the prose", async () => {
  const played = await playCoachReply(
    ["Before ", CARD_JSON, " after"],
    async () => null,
  );
  assert.equal(played.streamed, "Before ");
  assert.equal(
    played.delivery.saved,
    `Before ${QUESTION_CARD_FALLBACK} after`,
  );
  assert.equal(played.live, played.delivery.saved);
  assert.ok(played.delivery.events.every((event) => event.type === "chunk"));
  assert.doesNotMatch(played.delivery.saved, /\{/);
  assert.doesNotMatch(played.delivery.saved, /question_id/);
});

test("a brace that is not a question card still streams as prose", () => {
  const buffer = createCoachReplyBuffer();
  const text = visibleCoachChunk(true, buffer, "Use a set {of ideas} today.");
  assert.equal(text, "Use a set {of ideas} today.");
  assert.equal(buffer.isHolding(), false);
});

test("fresh learner context points at LO 1 and never says LO 0", () => {
  assert.equal(
    resolveCoachLoNumber({ requestedLo: 0, hasMasteryRows: false }),
    1,
  );
  assert.equal(
    resolveCoachLoNumber({ requestedLo: 8, hasMasteryRows: false }),
    1,
  );
  assert.equal(
    resolveCoachLoNumber({ requestedLo: 8, hasMasteryRows: true }),
    8,
  );
  assert.equal(
    resolveCoachLoNumber({ requestedLo: 0, hasMasteryRows: true }),
    1,
  );
  assert.equal(
    resolveCoachLoNumber({ requestedLo: 30, hasMasteryRows: true }),
    1,
  );

  assert.equal(licLoFromUnknown({ lo_number: 0, title: "Zero" }), null);
  assert.equal(licLoFromUnknown({ lo_number: 25, title: "Too high" }), null);
  assert.equal(
    selectLicLo(
      {
        0: {
          loNumber: 0,
          title: "Zero",
          learningOutcomes: [],
          definitions: [],
          misconceptions: [],
          recap: [],
          examTips: [],
        },
      },
      0,
    ),
    null,
  );

  const lo = licLoFromUnknown({
    lo_number: 1,
    title: "Life cycles",
    learning_outcomes: ["Know a linear life cycle."],
  });
  assert.ok(lo);
  const pack = buildContextPack({
    lo,
    freshLearner: true,
    questionIds: ["q-1"],
  });
  const text = serializeContextPack(pack);
  const prompt = buildSlyCoachPrompt(pack);
  assert.equal(pack.loNumber, 1);
  assert.match(text, /LO 1: Life cycles/);
  assert.match(text, /Fresh learner: no mastery rows yet\. Start at LO 1: Life cycles\./);
  assert.doesNotMatch(text, /LO 0\b/);
  assert.doesNotMatch(text, /LO 25\b/);
  assert.doesNotMatch(prompt, /LO 0\b/);
  assert.match(prompt, /LO 1: Life cycles/);

  const missing = buildContextPack({ lo: null });
  const missingText = serializeContextPack(missing);
  assert.equal(missing.loNumber, 1);
  assert.doesNotMatch(missingText, /LO 0\b/);

  const zero = buildContextPack({
    lo: {
      loNumber: 0,
      title: "Zero",
      learningOutcomes: [],
      definitions: [],
      misconceptions: [],
      recap: [],
      examTips: [],
    },
  });
  assert.equal(zero.loNumber, 1);
  assert.equal(zero.title, "");
  assert.doesNotMatch(serializeContextPack(zero), /LO 0\b/);
  assert.doesNotMatch(serializeContextPack(zero), /Zero/);

  const staying = serializeContextPack(
    buildContextPack({
      lo: {
        loNumber: 2,
        title: "Governance structures",
        learningOutcomes: [],
        definitions: [],
        misconceptions: [],
        recap: [],
        examTips: [],
      },
    }),
  );
  assert.match(staying, /LO 2: Governance structures/);
  assert.doesNotMatch(staying, /Fresh learner/);
  assert.doesNotMatch(staying, /LO 0\b/);
});
