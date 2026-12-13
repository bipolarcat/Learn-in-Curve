import Image from "next/image";
import Link from "next/link";

const FOUNDER_NAME = "Sim Samaar Shened";
const FOUNDER_IMAGE = "/brand/sim-profile.jpg";

/**
 * Short credibility strip for the home page - PMQ holder / founder.
 * Same cream paper language as the rest of `/` (no sand band).
 *
 * Not mounted on `/` for now (LIC-235). Keep this file until the strip is ready.
 */
export function HomeFounderStrip() {
  return (
    <section
      aria-labelledby="home-founder-heading"
      className="wrap pb-2 pt-1 sm:pb-3 sm:pt-2"
    >
      <div className="mx-auto flex max-w-[40rem] items-start gap-3.5 border-t border-ink/10 pt-6 sm:max-w-[46rem] sm:gap-4 sm:pt-7">
        <div className="relative mt-0.5 size-12 shrink-0 overflow-hidden rounded-full bg-avatar-plate ring-1 ring-ink/15 sm:size-14">
          <Image
            src={FOUNDER_IMAGE}
            alt=""
            width={112}
            height={112}
            className="h-full w-full object-cover object-top"
          />
        </div>
        <div className="min-w-0 text-left">
          <p
            id="home-founder-heading"
            className="m-0 font-body text-[12px] font-semibold tracking-tight text-teal"
          >
            Built by a PMQ holder
          </p>
          <p className="mt-1 font-display text-[1.05rem] font-semibold leading-snug tracking-[-0.02em] text-ink sm:text-[1.15rem]">
            {FOUNDER_NAME} founded Learn in Curve after passing the APM PMQ, so
            the product is built for how the exam actually works.
          </p>
          <p className="mt-2 font-body text-[13px] leading-relaxed text-ink/60 sm:text-[14px]">
            <Link
              href="/about"
              className="font-semibold text-orange underline-offset-2 hover:underline"
            >
              About Sim
            </Link>
            <span className="text-ink/30"> · </span>
            Free to start. Pro is a one-off upgrade if you want more practice.
          </p>
        </div>
      </div>
    </section>
  );
}
