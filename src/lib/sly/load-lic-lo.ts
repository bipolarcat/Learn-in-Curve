import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { LicLoContent } from "@/lib/sly/context-pack";
import { notesToLicLo } from "@/lib/sly/notes-to-pack";

/**
 * PMQ lesson notes for the v4 coach (LIC-276).
 *
 * Reads `content/v2`, which is in the repo and is what `npm run test:sly`
 * checks. `loadLoContent` reads `PMQ in 5 days/content`, which is gitignored,
 * so it finds nothing on a deploy and the coach had no lesson content.
 */
const cache = new Map<number, LicLoContent>();

export function loadLicLo(loNumber: number): LicLoContent | null {
  if (!Number.isInteger(loNumber) || loNumber < 1 || loNumber > 24) return null;
  const cached = cache.get(loNumber);
  if (cached) return cached;
  const file = join(process.cwd(), "content", "v2", `lo${loNumber}.json`);
  if (!existsSync(file)) {
    console.error(`sly lesson notes missing: LO ${loNumber}`);
    return null;
  }
  const lo = notesToLicLo(JSON.parse(readFileSync(file, "utf8")));
  if (lo) cache.set(loNumber, lo);
  return lo;
}
