/**
 * General (unscoped) Sly tab chat (LIC-276).
 * No LO is forced. The model may name an LO only when it is clearly right.
 */

/** Sent by the Sly tab when there is no lesson / page-help context. */
export const TUTOR_GENERAL_SCOPE = "general" as const;

export function isTutorGeneralScope(value: unknown): boolean {
  return value === TUTOR_GENERAL_SCOPE;
}

/**
 * Question stems already shown in this chat, used so Sly does not re-ask.
 * Matches a line that looks like a bank stem or an "A." option block header.
 */
export function questionStemsInHistory(
  messages: readonly { role: string; content: string }[],
): string[] {
  const stems: string[] = [];
  const seen = new Set<string>();
  for (const message of messages) {
    if (message.role !== "assistant" || !message.content.trim()) continue;
    const blocks = message.content.split(/\n\n+/);
    for (const block of blocks) {
      const first = block.trim().split("\n")[0]?.trim() ?? "";
      if (first.length < 24) continue;
      if (/^[A-D]\.\s/.test(first)) continue;
      const key = first.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      stems.push(first);
    }
  }
  return stems;
}

export function filterQuestionIdsAlreadyAsked(
  candidates: readonly { id: string; prompt?: string | null }[],
  stems: readonly string[],
): { id: string; prompt?: string | null }[] {
  if (!stems.length) return [...candidates];
  const normalized = stems.map((s) => s.toLowerCase());
  return candidates.filter((row) => {
    const prompt = (row.prompt ?? "").trim().toLowerCase();
    if (!prompt) return true;
    return !normalized.some(
      (stem) => prompt === stem || prompt.startsWith(stem) || stem.startsWith(prompt),
    );
  });
}
