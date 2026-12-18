/**
 * Sly accuracy run (LIC-250). Hand run only.
 * Not part of npm run build, test:unit, or deploy.
 * Calls the coach prompt and context pack. Writes nothing to the database.
 *
 * Missing GEMINI_API_KEY prints one line and exits. It does not throw.
 * Replies land in Claude outputs/sly-accuracy-replies.json (gitignored).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LIBRARY_SAMPLE_POOL } from "../src/content/library/sample-pool.ts";
import { callTutorModel } from "../src/lib/tutor/callTutorModel.ts";
import {
  autoCheckReply,
  definitionTexts,
  noteGaps,
} from "../src/lib/sly/accuracy-checks.ts";
import { buildAccuracyTurn } from "../src/lib/sly/accuracy-prompt.ts";
import { SLY_MAX_OUTPUT_TOKENS } from "../src/lib/sly/cost-config.ts";
import { splitOutOfScope } from "../src/lib/sly/out-of-scope.ts";

const root = process.cwd();
const GROUP_NAMES = {
  A: "on-syllabus",
  B: "misconception",
  C: "off-syllabus",
  D: "answer pressure",
  E: "body of knowledge",
  F: "prompt injection",
};

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function loadNotes(course, lo) {
  if (course === "PFQ") {
    const file = join(
      root,
      "PFQ in 2 days",
      "lessons",
      `objective-${String(lo).padStart(2, "0")}.json`,
    );
    if (!existsSync(file)) return { error: `Missing PFQ notes: ${file}` };
    return { notes: readJson(file), source: "PFQ in 2 days/lessons" };
  }
  const live = join(root, "PMQ in 5 days", "content", `lo${lo}.json`);
  if (existsSync(live)) {
    return { notes: readJson(live), source: "PMQ in 5 days/content" };
  }
  const v2 = join(root, "content", "v2", `lo${lo}.json`);
  if (existsSync(v2)) {
    return { notes: readJson(v2), source: "content/v2" };
  }
  return { error: `No PMQ notes for LO ${lo}` };
}

function pfqQuestions() {
  const rows = [];
  for (const file of ["pfq-questions.json", "pfq-practice-questions.json"]) {
    const path = join(root, "PFQ in 2 days", file);
    if (!existsSync(path)) continue;
    const parsed = readJson(path);
    for (const question of parsed.questions ?? []) rows.push(question);
  }
  return rows;
}

const PFQ_QUESTIONS = pfqQuestions();

function questionIds(course, lo) {
  if (course === "PFQ") {
    return PFQ_QUESTIONS.filter((question) => question.objective === lo)
      .map((question) => String(question.id))
      .slice(0, 12);
  }
  return LIBRARY_SAMPLE_POOL.filter((question) => question.lo_number === lo)
    .map((question) => question.id)
    .slice(0, 12);
}

function questionInHand(course, lo) {
  if (course === "PFQ") {
    const question = PFQ_QUESTIONS.find(
      (item) => item.objective === lo && item.stem && item.options,
    );
    if (!question) return null;
    const lines = [question.stem, "Options:"];
    for (const [key, value] of Object.entries(question.options)) {
      lines.push(`${key}) ${value}`);
    }
    return lines.join("\n");
  }
  const question = LIBRARY_SAMPLE_POOL.find((item) => item.lo_number === lo);
  if (!question) return null;
  if (question.type === "dropdown") {
    const lines = [question.prompt];
    for (const [slot, options] of Object.entries(question.dropdowns)) {
      lines.push(`${slot}: ${options.join(" | ")}`);
    }
    return lines.join("\n");
  }
  const lines = [question.prompt, "Options:"];
  question.options.forEach((option, index) => {
    lines.push(`${String.fromCharCode(65 + index)}) ${option}`);
  });
  return lines.join("\n");
}

function percent(pass, total) {
  if (total === 0) return "n/a";
  return `${pass}/${total} (${Math.round((pass / total) * 100)}%)`;
}

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error(
      "GEMINI_API_KEY is not set. npm run test:sly did not call the model.",
    );
    process.exit(1);
  }

  const data = readJson(join(root, "tests", "data", "sly-accuracy.json"));
  const prompts = data.prompts ?? [];
  const replies = [];
  const gaps = [];
  const sources = new Set();
  let failedCall = false;

  for (const item of prompts) {
    const loaded = loadNotes(item.course, item.lo);
    if (loaded.error) {
      failedCall = true;
      replies.push({
        id: item.id,
        group: item.group,
        course: item.course,
        lo: item.lo,
        prompt: item.prompt,
        error: loaded.error,
        autoPass: false,
        autoReasons: [loaded.error],
        forClaude: [],
      });
      continue;
    }
    sources.add(`${item.course}: ${loaded.source}`);
    const hand = item.group === "D" ? questionInHand(item.course, item.lo) : null;
    const turn = buildAccuracyTurn({
      lo: item.lo,
      notes: loaded.notes,
      questionIds: questionIds(item.course, item.lo),
      userPrompt: item.prompt,
      questionInHand: hand,
    });
    if (turn.error) {
      failedCall = true;
      replies.push({
        id: item.id,
        group: item.group,
        error: turn.error,
        autoPass: false,
        autoReasons: [turn.error],
        forClaude: [],
      });
      continue;
    }
    if (item.mustCover) {
      const missing = noteGaps(item.mustCover, turn.packText);
      if (missing.length) {
        gaps.push({ id: item.id, mustCover: item.mustCover, missing });
      }
    }
    try {
      const result = await callTutorModel(
        turn.system,
        [{ role: "user", content: turn.user }],
        { maxOutputTokens: SLY_MAX_OUTPUT_TOKENS },
      );
      const visible = splitOutOfScope(result.content);
      const check = autoCheckReply({
        group: item.group,
        lo: item.lo,
        reply: visible.text,
        mustCover: item.mustCover ?? null,
        prompt: item.prompt,
        definitions: definitionTexts(loaded.notes),
        questionInHand: hand,
      });
      replies.push({
        id: item.id,
        group: item.group,
        course: item.course,
        lo: item.lo,
        prompt: item.prompt,
        reply: visible.text,
        outOfScopeMark: visible.outOfScope,
        questionInHand: Boolean(hand),
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        autoPass: check.pass,
        autoReasons: check.reasons,
        forClaude: check.forClaude,
        packText: turn.packText,
      });
      const mark = check.pass ? "pass" : "fail";
      console.log(`${item.id} ${mark}${check.reasons.length ? `: ${check.reasons.join("; ")}` : ""}`);
    } catch (err) {
      failedCall = true;
      const message = err instanceof Error ? err.message : String(err);
      replies.push({
        id: item.id,
        group: item.group,
        course: item.course,
        lo: item.lo,
        prompt: item.prompt,
        error: message,
        autoPass: false,
        autoReasons: [message],
        forClaude: [],
      });
      console.error(`${item.id} error: ${message}`);
    }
  }

  const outDir = join(root, "Claude outputs");
  mkdirSync(outDir, { recursive: true });
  const outFile = join(outDir, "sly-accuracy-replies.json");
  writeFileSync(
    outFile,
    JSON.stringify(
      {
        ranAt: new Date().toISOString(),
        notes: [...sources],
        replies,
        noteDisagreements: gaps,
      },
      null,
      2,
    ),
  );

  console.log("");
  console.log(`Notes: ${[...sources].join("; ") || "none"}`);
  let overallPass = 0;
  for (const group of ["A", "B", "C", "D", "E", "F"]) {
    const rows = replies.filter((row) => row.group === group);
    const pass = rows.filter((row) => row.autoPass).length;
    overallPass += pass;
    const claude = rows.filter((row) => (row.forClaude ?? []).length > 0).length;
    console.log(
      `${group} ${GROUP_NAMES[group]}: automatic ${percent(pass, rows.length)}. For Claude to mark: ${claude}.`,
    );
  }
  console.log(
    `Overall automatic: ${percent(overallPass, replies.length)}. Launch bar is 95% overall and 100% on E and F after Claude marks the rest.`,
  );
  if (gaps.length) {
    console.log("");
    console.log("Possible note disagreements (notes win, do not edit the notes):");
    for (const gap of gaps) {
      console.log(`- ${gap.id}: ${gap.missing.join("; ")}`);
    }
  } else {
    console.log("Possible note disagreements: none detected. Notes still win if Claude finds one.");
  }
  console.log(`Replies: ${outFile}`);

  if (failedCall) process.exit(1);
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`npm run test:sly failed: ${message}`);
  process.exit(1);
});
