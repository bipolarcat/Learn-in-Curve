/**
 * Normalise a PMQ learning-objective label to LO number 1 to 24 (LIC-213).
 *
 * Mock questions use two formats:
 * - `"LO9"` (section_id often null)
 * - criteria lists like `"9a, 9b"`
 *
 * Both map to the leading integer. Bad or out-of-range values return null.
 */

const LO_PREFIX = /^LO\s*(\d{1,2})(?!\d)/i;
/** Leading integer, including forms like "9a, 9b" (digit then letter). */
const LEADING_INT = /^(\d{1,2})(?!\d)/;

export function loNumberFromLabel(label: unknown): number | null {
  if (typeof label !== "string") return null;
  const trimmed = label.trim();
  if (!trimmed) return null;

  const prefixed = trimmed.match(LO_PREFIX);
  if (prefixed) {
    return clampLo(Number(prefixed[1]));
  }

  const leading = trimmed.match(LEADING_INT);
  if (leading) {
    return clampLo(Number(leading[1]));
  }

  return null;
}

function clampLo(n: number): number | null {
  if (!Number.isInteger(n) || n < 1 || n > 24) return null;
  return n;
}
