"use client";

import dynamic from "next/dynamic";

/**
 * Client split for the v4 homepage. `next/dynamic` inside this client module
 * keeps the question card, ribbon, FAQ and activity demos out of the
 * flag-off page bundle. The server page only renders this when `v4_site` is on.
 */
export const V4BankQuestion = dynamic(() =>
  import("@/components/v4-site/home/V4BankQuestion").then(
    (mod) => mod.V4BankQuestion,
  ),
);

export const V4TopicRibbon = dynamic(() =>
  import("@/components/v4-site/home/V4TopicRibbon").then(
    (mod) => mod.V4TopicRibbon,
  ),
);

export const V4ActivitySection = dynamic(
  () =>
    import("@/components/v4-site/home/V4ActivitySection").then(
      (mod) => mod.V4ActivitySection,
    ),
  { loading: () => <div className="min-h-[28rem]" aria-hidden /> },
);

export const V4HomeFaq = dynamic(() =>
  import("@/components/v4-site/home/V4HomeFaq").then((mod) => mod.V4HomeFaq),
);
