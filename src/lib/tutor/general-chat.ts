/**
 * General (unscoped) Sly tab chat (LIC-276).
 * No LO is forced. The model may name an LO only when it is clearly right.
 */

/** Sent by the Sly tab when there is no lesson / page-help context. */
export const TUTOR_GENERAL_SCOPE = "general" as const;

export function isTutorGeneralScope(value: unknown): boolean {
  return value === TUTOR_GENERAL_SCOPE;
}

/** Enough to stop a repeat without carrying the whole chat. */
export const ASKED_STEM_LIMIT = 30;

const OPTION_LINE = /^A[.)]\s/;
const INLINE_OPTIONS = /\sA[.)]\s+\S[\s\S]*?\sB[.)]\s+\S/;

/**
 * Stems of the questions Sly has already asked in this chat, oldest first.
 * A stem is the line right before an "A." option, or the text before options
 * that run on in the same line. Other text is ignored.
 */
export function questionStemsInHistory(
  messages: readonly { role: string; content: string }[],
): string[] {
  const stems = new Map<string, string>();
  const add = (text: string) => {
    const stem = text.trim();
    if (stem.length < 12) return;
    const key = stem.toLowerCase();
    stems.delete(key);
    stems.set(key, stem);
  };
  for (const message of messages) {
    if (message.role !== "assistant") continue;
    const lines = message.content
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
    lines.forEach((line, index) => {
      const previous = lines[index - 1];
      if (OPTION_LINE.test(line)) {
        if (previous) add(previous);
        return;
      }
      const inline = line.match(INLINE_OPTIONS);
      if (inline?.index != null) add(line.slice(0, inline.index));
    });
  }
  return [...stems.values()].slice(-ASKED_STEM_LIMIT);
}

/** Drop bank questions whose stem is already in the chat. */
export function filterQuestionIdsAlreadyAsked<
  T extends { id: string; prompt?: string | null },
>(candidates: readonly T[], stems: readonly string[]): T[] {
  const flat = (text: string) =>
    text.replace(/\s+/g, " ").trim().toLowerCase();
  const asked = stems.map(flat);
  return candidates.filter((row) => {
    const prompt = flat(row.prompt ?? "");
    if (!prompt) return true;
    // A long prompt can span lines, so its last line is the stem.
    return !asked.some((stem) => prompt === stem || prompt.endsWith(stem));
  });
}
