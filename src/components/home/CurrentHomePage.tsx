import dynamic from "next/dynamic";
import { HomeBrandHero } from "@/components/HomeBrandHero";
import { HomeFaq } from "@/components/HomeFaq";
import { HomeMethodBand } from "@/components/HomeMethodBand";
import { TestingMethod } from "@/components/TestingMethod";

/**
 * Today's homepage. Loaded only when `v4_site` is off, so its client
 * graph stays off the v4 homepage and the v4 graph stays off this one.
 */
const SlyShowcase = dynamic(
  () =>
    import("@/components/SlyShowcase").then((m) => ({
      default: m.SlyShowcase,
    })),
  {
    loading: () => <div className="min-h-[28rem] w-full" aria-hidden />,
  },
);

const LabActivityDemo = dynamic(
  () =>
    import("@/components/lab/LabActivityDemo").then((m) => ({
      default: m.LabActivityDemo,
    })),
  {
    loading: () => (
      <div
        className="mx-auto mt-8 min-h-[22rem] w-full sm:mt-10"
        aria-hidden
      />
    ),
  },
);

export function CurrentHomePage({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <>
      <HomeBrandHero />

      {/* HomeFounderStrip hidden for now (LIC-235): needs more work before it ships again. */}

      <HomeMethodBand>
        <TestingMethod embedded />
        <LabActivityDemo isSignedIn={isSignedIn} embedded />
      </HomeMethodBand>

      <SlyShowcase isSignedIn={isSignedIn} />

      <HomeFaq />
    </>
  );
}
