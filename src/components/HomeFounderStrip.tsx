import Image from "next/image";
import Link from "next/link";

const FOUNDER_NAME = "Sim Samaar Shened";
const FOUNDER_IMAGE = "/brand/sim-profile.jpg";

/**
 * Short credibility strip for the home page - PMQ holder / founder.
 * Full story stays on /about.
 */
export function HomeFounderStrip() {
  return (
    <section
      aria-labelledby="home-founder-heading"
      className="border-y border-black/[0.06] bg-sand/35"
    >
      <div className="wrap py-8 sm:py-10">
        <div className="mx-auto flex max-w-[40rem] flex-col items-center gap-4 text-center sm:max-w-[46rem] sm:flex-row sm:items-center sm:gap-5 sm:text-left">
          <div className="relative size-16 shrink-0 overflow-hidden rounded-full bg-avatar-plate ring-1 ring-ink/15 sm:size-[4.5rem]">
            <Image
              src={FOUNDER_IMAGE}
              alt=""
              width={144}
              height={144}
              className="h-full w-full object-cover object-center"
            />
          </div>
          <div className="min-w-0">
            <p
              id="home-founder-heading"
              className="m-0 font-body text-[12px] font-semibold tracking-tight text-olive"
            >
              Built by a PMQ holder
            </p>
            <p className="mt-1 font-display text-[1.15rem] font-semibold leading-snug tracking-[-0.02em] text-ink sm:text-[1.25rem]">
              {FOUNDER_NAME} founded Learn in Curve after passing the APM PMQ
              - so the product is built for how the exam actually works.
            </p>
            <p className="mt-2 font-body text-[14px] leading-relaxed text-ink/65">
              <Link
                href="/about"
                className="font-semibold text-orange underline-offset-2 hover:underline"
              >
                About Sim
              </Link>
              {" · "}
              Free to start. Pro is a one-off upgrade if you want more practice.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
