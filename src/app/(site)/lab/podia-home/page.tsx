import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AvatarCircles } from "@/components/ui/avatar-circles";
import { AVATARS } from "@/lib/avatars";
import { buildTitle } from "@/lib/seo/title";
import styles from "./podia-home.module.css";

export const metadata: Metadata = {
  title: buildTitle("Lab: Podia-style home"),
  robots: { index: false, follow: false },
};

const TRUST_IDS = AVATARS.map((a) => a.id);

const PILLARS = [
  {
    eyebrow: "Free mock",
    title: "Know where you stand before you revise",
    body: "Fifteen PMQ-style questions. Instant score. A clear topic breakdown when you want it.",
    href: "/free-mock-exam/apm-pmq",
    cta: "Try the free PMQ mock",
    image: "/Landing page/Learn the full syllabus/1.png",
    imageAlt: "Practice question on Learn in Curve",
    flip: false,
  },
  {
    eyebrow: "Course",
    title: "A path you can finish around a day job",
    body: "Short lessons, quizzes, and progress that sticks. Built for evenings and lunch breaks, not marathon study days.",
    href: "/courses/pmq-in-5-days",
    cta: "Open PMQ in 5 Days",
    image: "/Landing page/Learn the full syllabus/4.png",
    imageAlt: "Course pathway on Learn in Curve",
    flip: true,
  },
  {
    eyebrow: "Sly",
    title: "Unstick a topic in minutes",
    body: "Ask exam-scoped questions when a concept will not land. Free to try. Solo or AI Pro when you want more.",
    href: "/sly",
    cta: "Meet Sly",
    image: "/Landing page/Learn the full syllabus/5.png",
    imageAlt: "Sly tutor on Learn in Curve",
    flip: false,
  },
] as const;

const FAQS = [
  {
    q: "Is it free to start?",
    a: (
      <>
        Yes. Start with the free mock and the free course path.{" "}
        <Link href="/courses/pmq-in-5-days/pricing">Pro is £20 one-off</Link> if
        you want more practice and mocks.
      </>
    ),
  },
  {
    q: "What is the APM PMQ pass mark?",
    a: "The real exam pass mark is 55% (88 of 160). The free mock shows your percentage so you can see how you are tracking.",
  },
  {
    q: "Is this official APM material?",
    a: "No. Learn in Curve is not affiliated with or endorsed by APM. Our material is original revision aimed at their published syllabus.",
  },
] as const;

/**
 * Lab v2: Podia-calm marketing shell (near-white, soft product frames, air).
 * LIC orange accent only. Not live until approved.
 */
export default function PodiaHomeLabPage() {
  return (
    <div className={styles.page}>
      <div className={styles.labNote}>
        <div className={styles.wrap} style={{ padding: "0.85rem 0" }}>
          <p style={{ margin: 0, fontSize: 12, color: "rgb(26 24 20 / 0.55)" }}>
            Lab · Podia-calm home v2 · not live ·{" "}
            <Link href="/" style={{ color: "#d5501f", fontWeight: 600 }}>
              Live home
            </Link>
          </p>
        </div>
      </div>

      <section className={styles.hero}>
        <div className={`${styles.wrap} ${styles.heroGrid}`}>
          <div>
            <p className={styles.eyebrow}>APM PMQ and PFQ exam revision</p>
            <h1 className={styles.title}>
              Revise in a way that actually{" "}
              <span className={styles.accent}>sticks</span>
            </h1>
            <p className={styles.lede}>
              Free mock. Clear lessons. Sly when you get stuck. Built for people
              who need to pass, not collect another PDF.
            </p>
            <div className={styles.ctaRow}>
              <Link
                href="/free-mock-exam/apm-pmq"
                className={styles.primaryCta}
              >
                Try the free PMQ mock
              </Link>
              <Link href="/courses" className={styles.secondaryCta}>
                Explore courses
              </Link>
            </div>
            <div className={styles.trust}>
              <AvatarCircles avatarIds={TRUST_IDS} />
              <p className={styles.trustLabel}>Trusted by 200+ learners</p>
            </div>
          </div>

          <div className={styles.productFrame} aria-hidden>
            <div className={styles.productChrome}>
              <span className={styles.dot} />
              <span className={styles.dot} />
              <span className={styles.dot} />
            </div>
            <div className={styles.productBody}>
              <p className={styles.productEyebrow}>Mock complete</p>
              <p className={styles.productScore}>73%</p>
              <p className={styles.productMeta}>
                11 of 15 correct. Real exam pass mark is 55%.
              </p>
              <div className={styles.bars}>
                {[
                  { label: "Life cycles", pct: 100 },
                  { label: "Risk", pct: 67 },
                  { label: "Stakeholders", pct: 50 },
                ].map((row) => (
                  <div key={row.label} className={styles.barRow}>
                    <span>{row.label}</span>
                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span style={{ textAlign: "right", color: "rgb(26 24 20 / 0.5)" }}>
                      {row.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.proof}>
        <div className={`${styles.wrap} ${styles.proofGrid}`}>
          {[
            { n: "200+", l: "learners already revising here" },
            { n: "15", l: "questions in the free PMQ mock" },
            { n: "£20", l: "one-off Pro if you want more" },
          ].map((item) => (
            <div key={item.n}>
              <p className={styles.proofNum}>{item.n}</p>
              <p className={styles.proofLabel}>{item.l}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.wrap}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>
              One place to prepare properly
            </h2>
            <p className={styles.sectionLede}>
              Mock first. Course when you are ready. Help when a topic will not
              stick.
            </p>
          </div>

          {PILLARS.map((pillar) => (
            <article
              key={pillar.title}
              className={`${styles.pillar} ${pillar.flip ? styles.pillarFlip : ""}`}
            >
              <div className={styles.pillarCopy}>
                <p className={styles.pillarEyebrow}>{pillar.eyebrow}</p>
                <h3 className={styles.pillarTitle}>{pillar.title}</h3>
                <p className={styles.pillarBody}>{pillar.body}</p>
                <Link href={pillar.href} className={styles.pillarLink}>
                  {pillar.cta}
                </Link>
              </div>
              <div className={styles.pillarMedia}>
                <Image
                  src={pillar.image}
                  alt={pillar.imageAlt}
                  fill
                  className="object-cover object-top"
                  sizes="(max-width: 900px) 100vw, 34rem"
                />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.founder}>
        <div className={styles.wrap}>
          <div className={styles.founderInner}>
            <div className={styles.founderPhoto}>
              <Image
                src="/brand/sim-profile.jpg"
                alt=""
                fill
                sizes="80px"
                className="object-cover object-top"
              />
            </div>
            <div>
              <p className={styles.founderKicker}>Built by a PMQ holder</p>
              <p className={styles.founderQuote}>
                Sim Samaar Shened founded Learn in Curve after sitting the APM
                PMQ, so the product follows how the exam actually works.
              </p>
              <p className={styles.founderMeta}>
                <Link href="/about">About Sim</Link>
                {" · "}
                Free to start. Upgrade only if it earns it.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.faq}>
        <div className={styles.wrap}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>Questions, answered</h2>
          </div>
          <div className={styles.faqList}>
            {FAQS.map((item) => (
              <details key={item.q} className={styles.faqItem}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.close}>
        <div className={styles.wrap}>
          <h2 className={styles.closeTitle}>Start with the free mock</h2>
          <p className={styles.closeLede}>
            Fifteen questions. Instant score. No account needed to begin.
          </p>
          <div className={styles.closeCtas}>
            <Link
              href="/free-mock-exam/apm-pmq"
              className={styles.primaryCta}
            >
              Try the free PMQ mock
            </Link>
            <Link href="/auth/sign-up" className={styles.closeSecondary}>
              Create a free account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
