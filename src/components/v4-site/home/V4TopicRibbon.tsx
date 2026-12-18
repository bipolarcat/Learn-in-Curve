"use client";

import { useEffect, useId, useRef } from "react";
import { HOME_RIBBON_TOPICS } from "@/lib/v4-site/home-copy";
import "@/components/v4-site/home/v4-recall-look.css";

const GAP = "\u2003\u2003\u2726\u2003\u2003";
const RIBBON_TEXT = `${HOME_RIBBON_TOPICS.join(GAP)}${GAP}`.repeat(4);

/**
 * Dark topic ribbon on a curve. Only the text offset moves, and only when
 * the visitor has not asked for reduced motion.
 */
export function V4TopicRibbon() {
  const rawId = useId();
  const pathId = `v4-ribbon-${rawId.replace(/:/g, "")}`;
  const textRef = useRef<SVGTextPathElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;

    let offset = 0;
    let length = 0;
    let last = 0;
    let frame = 0;

    const step = (now: number) => {
      frame = window.requestAnimationFrame(step);
      const node = textRef.current;
      if (!node) return;
      if (!length) {
        try {
          length = node.getComputedTextLength() / 2;
        } catch {
          length = 0;
        }
      }
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      offset -= dt * 0.035;
      if (length && offset < -length) offset += length;
      node.setAttribute("startOffset", offset.toFixed(1));
    };

    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <>
      <div
        aria-hidden
        className="overflow-hidden bg-[color:var(--v4-ink)] py-3 md:hidden"
      >
        <p className="v4-ribbon-phone m-0 whitespace-nowrap px-4 text-[15px] font-extrabold leading-6 text-[color:var(--v4-ground)]">
          {`${HOME_RIBBON_TOPICS.join("  ·  ")}  ·  `.repeat(2)}
        </p>
      </div>
    <div aria-hidden className="relative -mt-10 hidden h-[200px] overflow-hidden md:block">
      <svg
        viewBox="0 0 1440 200"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        fill="none"
      >
        <path
          id={pathId}
          d="M-40 150 C 240 40, 520 40, 760 110 S 1200 190, 1480 60"
          stroke="var(--v4-ink)"
          strokeWidth="46"
          strokeLinecap="round"
        />
        <text
          fill="currentColor"
          className="text-[color:var(--v4-ground)]"
          style={{
            fontFamily: "var(--font-inter-tight), Inter Tight, system-ui, sans-serif",
            fontWeight: 800,
            fontSize: 18,
          }}
          dy="6"
        >
          <textPath ref={textRef} href={`#${pathId}`} startOffset="0">
            {RIBBON_TEXT}
          </textPath>
        </text>
      </svg>
    </div>
    </>
  );
}
