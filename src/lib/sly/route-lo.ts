/**
 * Which LO a learner's message is about (LIC-276).
 *
 * Plain word matching against our own LO titles and definition terms, so the
 * Sly tab can ground an answer in the right LO without pinning LO 1. A tie or
 * no match returns null. No model call.
 */

export type LoTopic = {
  loNumber: number;
  title: string;
  terms: string[];
};

/** Title words too common to name a topic on their own. */
const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "arrangement",
  "control",
  "development",
  "for",
  "in",
  "management",
  "of",
  "or",
  "project",
  "resolution",
  "the",
]);

function words(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).map((word) =>
    word.length > 3 && word.endsWith("s") && !word.endsWith("ss")
      ? word.slice(0, -1)
      : word,
  );
}

/** "Output / outcome" or "Minimum viable product (MVP)" become phrases. */
function termPhrases(term: string): string[][] {
  const inBrackets = [...term.matchAll(/\(([^)]*)\)/g)].map((m) => m[1] ?? "");
  const outside = term.replace(/\([^)]*\)/g, " ");
  return [outside, ...inBrackets]
    .flatMap((part) => part.split("/"))
    .map((part) => words(part))
    .filter((part) => part.length > 0);
}

function containsPhrase(message: string[], phrase: string[]): boolean {
  for (let i = 0; i + phrase.length <= message.length; i += 1) {
    if (phrase.every((word, offset) => message[i + offset] === word)) {
      return true;
    }
  }
  return false;
}

/** "LO 5" or "learning objective 5" in the message. 1 to 24 only. */
function namedLo(message: string): number | null {
  const match = message.match(
    /\b(?:lo|learning (?:objective|outcome))\s*(\d{1,2})\b/i,
  );
  const value = match ? Number(match[1]) : NaN;
  return value >= 1 && value <= 24 ? value : null;
}

export function routeLoFromMessage(
  message: string,
  topics: readonly LoTopic[],
): number | null {
  const named = namedLo(message);
  if (named != null) return named;

  const said = words(message);
  if (!said.length) return null;

  let bestLo: number | null = null;
  let bestScore = 0;
  let tied = false;
  for (const topic of topics) {
    let score = 0;
    const title = words(topic.title);
    for (const word of new Set(title)) {
      if (!STOP_WORDS.has(word) && said.includes(word)) score += 2;
    }
    if (title.length && containsPhrase(said, title)) score += 3;
    const seen = new Set<string>();
    for (const phrase of topic.terms.flatMap(termPhrases)) {
      const key = phrase.join(" ");
      if (seen.has(key)) continue;
      seen.add(key);
      if (phrase.length === 1 && STOP_WORDS.has(key)) continue;
      if (containsPhrase(said, phrase)) score += phrase.length + 1;
    }
    if (score === 0) continue;
    if (score > bestScore) {
      bestLo = topic.loNumber;
      bestScore = score;
      tied = false;
    } else if (score === bestScore) {
      tied = true;
    }
  }
  return tied ? null : bestLo;
}

/** Extra prompt section when the learner is on the Sly tab, not in a lesson. */
export function generalCoachSection(input: {
  topics: readonly LoTopic[];
  /** True when the message matched the LO in the context above. */
  matched: boolean;
}): string {
  const list = input.topics
    .map((topic) => `LO ${topic.loNumber}: ${topic.title}`)
    .join("; ");
  const lines = [
    "Sly tab (this section wins over the rules above where they differ):",
    "The learner is not in a lesson. They may ask about any part of the PMQ.",
    `The learning objectives are: ${list}.`,
  ];
  if (input.matched) {
    lines.push("Their question matches the LO above. Answer from it.");
  } else {
    lines.push(
      "Their message does not name one topic. The LO above is context for this turn only.",
      "Do not say their question is covered by the LO above. Do not name an LO as the answer unless it is clearly the right one in the list.",
      "Do not steer them to a weakest topic unless they ask.",
      "If they ask what the exam covers, answer from the list. If they ask to be quizzed, use a question card for the LO that matches.",
      "If you cannot tell which topic they mean, ask one short question.",
    );
  }
  return lines.join("\n");
}
