import { readFileSync } from "fs";
import { join } from "path";
import { LegalPage } from "@/components/LegalPage";
import { V4Legal, V4LegalBody } from "@/components/v4-site/V4Legal";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";
import { parseLegalDocument } from "@/lib/v4/legal-doc";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";

export const metadata = pageMetadata({
  path: "/terms",
  title: buildTitle("Terms of Service"),
  description:
    "The terms that govern use of Learn in Curve - accounts, courses, payments, acceptable use, and what happens if something goes wrong.",
});

export default async function TermsPage() {
  const content = readFileSync(
    join(process.cwd(), "legal", "TERMS_OF_SERVICE.md"),
    "utf-8",
  );

  const flags = await resolveV4Flags();
  if (flags.v4Site) {
    const doc = parseLegalDocument(content);
    return (
      <V4Legal
        active="terms"
        title={doc.title}
        updated={doc.updated}
        sections={doc.sections}
      >
        <V4LegalBody body={doc.body} sections={doc.sections} />
      </V4Legal>
    );
  }

  return <LegalPage content={content} />;
}
