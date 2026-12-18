/**
 * Display helpers for Sly replies (LIC-276).
 * Keeps the model text intact in storage; only shapes what the learner sees.
 */

/**
 * Put multiple-choice letters on their own lines when the model (or a card)
 * runs "A. … B. … C. …" together in one paragraph.
 */
export function formatTutorReplyForDisplay(text: string): string {
  if (!text) return text;
  // New paragraph before A-D option markers that follow other text on the same line.
  return text
    .replace(/([^\n])[ \t]+([A-D])\.\s+/g, "$1\n\n$2. ")
    // Older saved cards used one line break, which Markdown joins up.
    .replace(/\n+(?=[A-D]\.\s)/g, "\n\n");
}
