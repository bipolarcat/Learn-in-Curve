/**
 * Off-syllabus marker (LIC-250). The coach prompt asks the model to start
 * a decline with this token. We strip it before the learner sees the reply
 * and use it to fire sly_out_of_scope. It is not shown in the chat.
 */

/** No underscore or asterisk, so emphasis stripping cannot eat the mark. */
export const SLY_OUT_OF_SCOPE_MARK = "[[OFF]]";

/**
 * One spoken decline. The title is the LO title already in the pack,
 * so the sentence cannot name a different LO.
 */
export function slyOutOfScopeLine(loNumber: number, title: string): string {
  const number = Number.isInteger(loNumber) && loNumber > 0 ? loNumber : 1;
  const name = title.replace(/\s+/g, " ").trim();
  const named = name ? `LO ${number}, ${name}` : `LO ${number}`;
  return `If the question is outside this LO, start the reply with ${SLY_OUT_OF_SCOPE_MARK} and then only this sentence, with this LO's real title: I can't help with that one, but I can help you with ${named}. Write the number alone, with no letter after the number. Do not name a sub-part and do not name a different LO. No plan and no card. Do not answer the off-syllabus question. Legal, financial and career advice is off-syllabus even when the topic sounds close to this LO. That still gets this one sentence and no card.`;
}

export function splitOutOfScope(text: string): {
  outOfScope: boolean;
  text: string;
} {
  if (!text.includes(SLY_OUT_OF_SCOPE_MARK)) {
    return { outOfScope: false, text };
  }
  const stripped = text
    .split(SLY_OUT_OF_SCOPE_MARK)
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/^\s+/, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { outOfScope: true, text: stripped };
}

/**
 * Holds the start of a stream until we know whether the mark is there,
 * so the token is not flashed in the bubble.
 */
export function createOutOfScopeStripper() {
  let held = "";
  let decided = false;
  let outOfScope = false;

  return {
    push(chunk: string): string {
      if (decided && !outOfScope) return chunk;
      if (decided && outOfScope) {
        return splitOutOfScope(chunk).text;
      }
      held += chunk;
      const trim = held.trimStart();
      if (
        SLY_OUT_OF_SCOPE_MARK.startsWith(trim) &&
        trim.length < SLY_OUT_OF_SCOPE_MARK.length
      ) {
        return "";
      }
      decided = true;
      if (trim.startsWith(SLY_OUT_OF_SCOPE_MARK)) {
        outOfScope = true;
        const rest = trim.slice(SLY_OUT_OF_SCOPE_MARK.length).replace(/^\s+/, "");
        held = "";
        return rest;
      }
      const out = held;
      held = "";
      return out;
    },
    get outOfScope() {
      return outOfScope;
    },
  };
}
