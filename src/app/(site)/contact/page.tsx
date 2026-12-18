import { ContactForm } from "./ContactForm";
import { V4Legal } from "@/components/v4-site/V4Legal";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { buildTitle } from "@/lib/seo/title";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";

export const metadata = pageMetadata({
  path: "/contact",
  title: buildTitle("Get in touch"),
  description:
    "Questions about the courses, feedback on a mock, or a collaboration idea - send Learn in Curve a message and we will get back to you.",
});

export default async function ContactPage() {
  const description =
    "Questions, feedback, or a collaboration idea - send a message and we'll get back to you.";
  const phone = "+44 7552 249 983";
  const email = "hello@learnincurve.com";
  const web = { label: "LearnInCurve.com", url: "https://www.LearnInCurve.com" };

  const flags = await resolveV4Flags();
  if (flags.v4Site) {
    return (
      <V4Legal active="contact" title="Get in touch" updated={null} sections={[]}>
        <ContactForm
          appearance="v4"
          description={description}
          phone={phone}
          email={email}
          web={web}
        />
      </V4Legal>
    );
  }

  return (
    <ContactForm
      description={description}
      phone={phone}
      email={email}
      web={web}
    />
  );
}
