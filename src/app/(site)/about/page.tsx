import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { ScrollReveal } from "@/components/ScrollReveal";
import { stampCtaPrimaryCompact } from "@/components/stamp-chip";
import { V4About } from "@/components/v4-site/V4About";
import styles from "./AboutPage.module.css";
import { buildTitle } from "@/lib/seo/title";
import { resolveV4Flags } from "@/lib/v4/resolve-flags";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://www.learnincurve.com";

const ABOUT_DESCRIPTION =
  "Sim Samaar Shened founded Learn in Curve, helping project managers prepare for the APM PMQ and PFQ with honest, practical study tools.";

export const metadata: Metadata = {
  title: buildTitle("Sim Samaar Shened, Founder"),
  description: ABOUT_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/about` },
  openGraph: {
    title: "Sim Samaar Shened, Founder of Learn in Curve",
    url: `${SITE_URL}/about`,
    description: ABOUT_DESCRIPTION,
    type: "profile",
    images: [{ url: `${SITE_URL}/brand/sim-profile.jpg` }],
  },
  // Without this block the page inherited the root layout's homepage title and
  // description on X/Slack/Teams cards (found in the 2026-10-15 SEO audit).
  twitter: {
    card: "summary",
    title: "Sim Samaar Shened, Founder of Learn in Curve",
    description: ABOUT_DESCRIPTION,
    images: [`${SITE_URL}/brand/sim-profile.jpg`],
  },
};

const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/simsamaarshened";
const FOUNDER_NAME = "Sim Samaar Shened";

/** Person + Organization structured data so Google can tie this page to Sim. */
const founderJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${SITE_URL}/about#sim`,
      name: FOUNDER_NAME,
      url: `${SITE_URL}/about`,
      image: `${SITE_URL}/brand/sim-profile.jpg`,
      jobTitle: "Founder",
      description:
        "Project management professional and founder of Learn in Curve. Trained as an architect, delivered infrastructure and rail programmes in London, holds the APM Project Management Qualification (PMQ).",
      knowsAbout: [
        "APM Project Management Qualification (PMQ)",
        "APM Project Fundamentals Qualification (PFQ)",
        "Project management",
        "Project controls",
        "AI in education",
      ],
      worksFor: { "@id": `${SITE_URL}/#organization` },
      alumniOf: [
        { "@type": "CollegeOrUniversity", name: "Heriot-Watt University" },
        { "@type": "CollegeOrUniversity", name: "Manipal University" },
      ],
      sameAs: [FOUNDER_LINKEDIN],
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Learn in Curve",
      url: SITE_URL,
      sameAs: [
        "https://www.linkedin.com/company/learn-in-curve/",
        "https://www.instagram.com/learn.in.curve/",
      ],
      founder: { "@id": `${SITE_URL}/about#sim` },
    },
  ],
}).replace(/</g, "\\u003c");

function LinkedInIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

function ArtFrame({
  src,
  alt,
  priority = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  return (
    <div className={styles.artFrame}>
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes="(max-width: 640px) 100vw, 240px"
        className="object-cover"
      />
    </div>
  );
}

type BlockProps = {
  id: string;
  title: string;
  src: string;
  alt: string;
  lead: string;
  body: ReactNode;
  artEnd?: boolean;
  priority?: boolean;
};

function AboutBlock({
  id,
  title,
  src,
  alt,
  lead,
  body,
  artEnd = false,
  priority = false,
}: BlockProps) {
  return (
    <section className={styles.block} aria-labelledby={id}>
      <div className={`${styles.row} ${artEnd ? styles.rowReverse : ""}`}>
        <ArtFrame src={src} alt={alt} priority={priority} />
        <div className={styles.copy}>
          <h2 id={id} className={styles.sectionTitle}>
            {title}
          </h2>
          <p className={styles.lead}>{lead}</p>
          <div className={styles.body}>{body}</div>
        </div>
      </div>
    </section>
  );
}

/**
 * About - one continuous cream-paper stack (hero → story → founder).
 * Copy from Notion “About section content update” (2026-08-06).
 */
export default async function AboutPage() {
  const flags = await resolveV4Flags();
  if (flags.v4Site) {
    return (
      <>
        <V4About />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: founderJsonLd }}
        />
      </>
    );
  }

  return (
    <div className={`relative text-ink ${styles.page}`}>
      <div className={`wrap ${styles.stack}`}>
        <section
          className={styles.hero}
          aria-labelledby="about-hero-title"
        >
          <div className={styles.heroInner}>
            <h1
              id="about-hero-title"
              className={`hero-enter ${styles.heroTitle}`}
              style={{ "--hero-i": 0 } as CSSProperties}
            >
              About{" "}
              <span className="whitespace-nowrap">
                Learn in <span className="text-orange">Curve</span>
              </span>
            </h1>
            <p
              className={`hero-enter ${styles.heroSupport}`}
              style={{ "--hero-i": 1 } as CSSProperties}
            >
              An AI-powered education platform helping project managers stay
              ahead of the curve
            </p>
          </div>
        </section>

        <div className={styles.story}>
          <ScrollReveal>
            <AboutBlock
              id="about-vision"
              title="Vision"
              src="/brand/inspo/about-vision.jpg"
              alt="Flat poster illustration of a person studying with a ticket-shaped booklet"
              priority
              lead="Professional learning shouldn't feel overwhelming, expensive, or impossible to fit into a busy life."
              body={
                <>
                  <p>
                    We believe anyone with the ambition to grow their career
                    should have access to clear, practical, and effective
                    learning tools.
                  </p>
                  <p>
                    Learn in Curve exists to transform the way professionals
                    prepare for qualifications by turning complex material into
                    structured learning journeys that fit around real work, real
                    commitments, and real life.
                  </p>
                </>
              }
            />
          </ScrollReveal>

          <ScrollReveal>
            <AboutBlock
              id="about-goal"
              title="Goal"
              src="/brand/inspo/about-goal.jpg"
              alt="Flat poster illustration of a figure before a bold orange arch"
              artEnd
              lead="Our goal is simple: help you walk into your exam with confidence, not uncertainty."
              body={
                <>
                  <p>
                    Every part of Learn in Curve is designed around one outcome:
                    helping you understand the material, build your knowledge,
                    test your progress, and achieve your qualification.
                  </p>
                  <p>
                    No endless slides. No overwhelming textbooks. Just focused
                    learning that moves you closer to passing.
                  </p>
                </>
              }
            />
          </ScrollReveal>

          <ScrollReveal>
            <AboutBlock
              id="about-values"
              title="Values"
              src="/brand/inspo/about-values.jpg"
              alt="Flat poster illustration of an orange stamp seal beside paper"
              lead="We believe learning should be honest, useful, and built around the learner, not the business model."
              body={
                <>
                  <p>
                    That means creating genuinely valuable free resources, being
                    transparent about what is included, and building features
                    that solve real problems rather than adding unnecessary
                    complexity.
                  </p>
                  <p>
                    We don&apos;t chase hype. We focus on building tools that
                    genuinely help people learn, grow, and succeed.
                  </p>
                </>
              }
            />
          </ScrollReveal>
        </div>

        <section className={styles.founder} aria-labelledby="about-founder">
          <ScrollReveal>
            <div className={styles.founderPanel}>
              <div className={styles.founderHeader}>
                <div className={styles.founderPhoto}>
                  <Image
                    src="/brand/sim-profile.jpg"
                    alt="Sim Samaar Shened, founder of Learn in Curve"
                    fill
                    sizes="88px"
                    className="object-cover object-top"
                  />
                </div>
                <div>
                  <h2 id="about-founder" className={styles.founderName}>
                    {FOUNDER_NAME}
                  </h2>
                  <p className={styles.founderRole}>Founder, Learn in Curve</p>
                </div>
              </div>

              <div className={styles.founderStory}>
                <p>
                  Hi, I&rsquo;m Sim. I&rsquo;m a project management
                  professional who trained as an architect before moving into
                  the delivery of major infrastructure and rail programmes in
                  London. I hold an MSc in Construction Project Management from
                  Heriot-Watt University, Edinburgh and the APM Project
                  Management Qualification.
                </p>
                <p>
                  I founded Learn in Curve after experiencing first-hand how
                  expensive, time-consuming, and inaccessible professional
                  learning can be. While managing complex projects and working
                  towards industry certifications, I saw an opportunity to use
                  AI to make learning more personalised, practical, and
                  genuinely effective.
                </p>
                <p>
                  For me, the biggest benefit of AI is simple: learning is now
                  at your fingertips. You no longer need to search through
                  endless pages or watch a two-hour YouTube video just to
                  understand one small topic. Ask a question, explore an idea,
                  and get to the answer in minutes.
                </p>
                <p>
                  What started as a tool to solve my own challenges has grown
                  into Learn in Curve, an AI-first learning platform built to
                  help professionals master new skills, earn certifications,
                  and accelerate their careers.
                </p>
              </div>

              <blockquote className={styles.founderQuote}>
                Exceptional learning should be accessible to everyone.
              </blockquote>

              <div className={styles.founderActions}>
                <a
                  href={FOUNDER_LINKEDIN}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${stampCtaPrimaryCompact} ${styles.founderLinkedIn}`}
                >
                  <LinkedInIcon className="shrink-0" />
                  Connect with Sim
                </a>
              </div>
            </div>
          </ScrollReveal>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: founderJsonLd }}
          />
        </section>
      </div>
    </div>
  );
}
