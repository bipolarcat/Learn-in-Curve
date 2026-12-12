import { readFileSync } from "fs";
import { join } from "path";
import { LegalPage } from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";

export const metadata = pageMetadata({
  path: "/terms",
  title: buildTitle("Terms of Service"),
  description:
    "The terms that govern use of Learn in Curve - accounts, courses, payments, acceptable use, and what happens if something goes wrong.",
});

export default function TermsPage() {
  const content = readFileSync(
    join(process.cwd(), "legal", "TERMS_OF_SERVICE.md"),
    "utf-8",
  );

  return <LegalPage content={content} />;
}
