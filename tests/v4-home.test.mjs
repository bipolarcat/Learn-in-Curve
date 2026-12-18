import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { formatGbp } from "../src/lib/pmq/constants.ts";
import { PMQ_PRO_PRICE_CENTS } from "../src/lib/courses/registry-data.ts";
import { homeFaqItems, HOME_METHOD, HOME_PILLARS } from "../src/lib/v4-site/home-copy.ts";

const homeFiles = [
  "src/lib/v4-site/home-copy.ts",
  "src/components/v4-site/home/V4HomePage.tsx",
  "src/components/v4-site/home/V4ActivitySection.tsx",
  "src/components/v4-site/home/V4BankQuestion.tsx",
  "src/components/v4-site/home/V4HomeFaq.tsx",
  "src/components/v4-site/home/V4TopicRibbon.tsx",
  "src/components/v4-site/home/V4HomeIslands.tsx",
  "src/lib/trial-questions.ts",
  "src/components/home/CurrentHomePage.tsx",
  "src/app/(site)/page.tsx",
];

test("v4 homepage keeps today's lines and reads the Pro price from config", () => {
  const price = formatGbp(PMQ_PRO_PRICE_CENTS);
  const items = homeFaqItems(price);
  assert.equal(items[0].linkLabel, `Pro is ${price} one-off`);
  assert.match(items[0].answer, /AI Pro adds Sly/);
  assert.match(items[1].answer, /160/);
  assert.match(items[1].answer, /55%/);
  assert.match(items[1].answer, /88 marks/);
  assert.match(items[1].answer, /60% guide/);
  assert.match(items[2].answer, /not affiliated with or endorsed by APM/);

  const copy = readFileSync("src/lib/v4-site/home-copy.ts", "utf8");
  assert.doesNotMatch(copy, /£\d/);
  assert.match(copy, /1,000\+ practice questions/);
  assert.match(copy, /Trusted by 200\+ learners/);
  assert.match(copy, /24 learning objectives and 71 learning outcomes/);
  assert.match(copy, /10 learning objectives and 59 learning outcomes/);
  assert.match(copy, /Ask three questions free, no sign-up required/);
  assert.equal(
    HOME_METHOD.paragraph.includes("what you actually know"),
    true,
  );
  assert.equal(HOME_PILLARS[0].src, "/brand/features/practice.webp");
  assert.equal(HOME_PILLARS[1].src, "/brand/features/misconceptions.webp");
  assert.equal(HOME_PILLARS[2].src, "/brand/features/memory.webp");
});

test("v4 homepage question comes from the bank copy, not the design sample", () => {
  const hero = readFileSync("src/components/v4-site/home/V4BankQuestion.tsx", "utf8");
  const page = readFileSync("src/components/v4-site/home/V4HomePage.tsx", "utf8");
  const slab = readFileSync("src/components/v4-site/home/V4ActivitySection.tsx", "utf8");
  assert.match(hero, /TRIAL_QUESTIONS/);
  assert.match(page, /questionId="Q20"/);
  assert.match(slab, /questionId="Q13"/);
  assert.match(slab, /HOME_RECALL_DEMOS/);
  assert.doesNotMatch(`${page}\n${slab}\n${hero}`, /Which of these is an output/);
  const trial = readFileSync("src/components/TrialQuiz.tsx", "utf8");
  const bank = readFileSync("src/lib/trial-questions.ts", "utf8");
  assert.match(trial, /@\/lib\/trial-questions/);
  assert.match(bank, /id: "Q20"/);
  assert.match(bank, /id: "Q13"/);
  assert.doesNotMatch(hero, /from "@\/components\/TrialQuiz"/);
});

test("flag off homepage stays mounted, and new home copy has no em or en dash", () => {
  const page = readFileSync("src/app/(site)/page.tsx", "utf8");
  const current = readFileSync("src/components/home/CurrentHomePage.tsx", "utf8");
  assert.match(page, /flags\.v4Site/);
  assert.match(page, /await import\("@\/components\/v4-site\/home\/V4HomePage"\)/);
  assert.match(page, /await import\("@\/components\/home\/CurrentHomePage"\)/);
  assert.doesNotMatch(page, /from "@\/components\/v4-site\/home\/V4HomePage"/);
  assert.doesNotMatch(page, /from "@\/components\/HomeBrandHero"/);
  assert.match(current, /HomeBrandHero/);
  assert.match(current, /HomeFaq/);
  const ribbon = readFileSync("src/components/v4-site/home/V4TopicRibbon.tsx", "utf8");
  assert.match(ribbon, /prefers-reduced-motion/);
  for (const file of homeFiles) {
    const text = readFileSync(file, "utf8");
    assert.equal(text.includes("\u2014"), false, file);
    assert.equal(text.includes("\u2013"), false, file);
  }
});
