/**
 * Split a legal markdown file into the shell title, the last-updated line,
 * a contents list, and the body. The body keeps the policy wording.
 * LIC-260.
 */

export type LegalSection = {
  id: string;
  label: string;
  depth: 2 | 3;
};

export type LegalDocument = {
  title: string;
  updated: string | null;
  sections: LegalSection[];
  body: string;
};

function slug(label: string): string {
  const cleaned = label
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "section";
}

function updatedValue(line: string): string {
  return line
    .trim()
    .replace(/^\*/, "")
    .replace(/\*$/, "")
    .replace(/^Last updated:\s*/i, "")
    .trim();
}

export function parseLegalDocument(markdown: string): LegalDocument {
  const lines = markdown.split("\n");
  let title = "";
  let updated: string | null = null;
  let skippedTitle = false;
  let skippedUpdated = false;
  const bodyLines: string[] = [];

  for (const line of lines) {
    if (!skippedTitle && /^#\s+/.test(line)) {
      title = line.replace(/^#\s+/, "").trim();
      skippedTitle = true;
      continue;
    }
    if (!skippedUpdated && /^\*?Last updated:/i.test(line.trim())) {
      updated = updatedValue(line);
      skippedUpdated = true;
      continue;
    }
    bodyLines.push(line);
  }

  const seen = new Map<string, number>();
  const sections: LegalSection[] = [];
  for (const line of bodyLines) {
    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const depth: 2 | 3 = match[1].length === 2 ? 2 : 3;
    const label = match[2].trim();
    const base = slug(label);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    sections.push({
      id: count === 0 ? base : `${base}-${count + 1}`,
      label,
      depth,
    });
  }

  return {
    title,
    updated,
    sections,
    body: bodyLines.join("\n").replace(/^\n+/, ""),
  };
}
