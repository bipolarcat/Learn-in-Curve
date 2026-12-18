/**
 * Decorative shapes for the public site (LIC-256).
 * Only these move. Callers set size and position. Motion classes live in
 * v4-tokens.css and stop under prefers-reduced-motion.
 */

import { cn } from "@/lib/utils";

type ShapeProps = {
  className?: string;
};

export function V4PeachCircle({ className = "" }: ShapeProps) {
  return (
    <div
      aria-hidden
      className={cn(
        "v4-site-bob rounded-full bg-[color:var(--v4-peach)]",
        className,
      )}
    />
  );
}

/** Green rounded square from the design. Green, so it reads on the forest slab. */
export function V4ForestSquare({
  className = "",
  radiusClass = "rounded-[22px]",
}: ShapeProps & { radiusClass?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "v4-site-jiggle bg-[color:var(--v4-green)]",
        radiusClass,
        className,
      )}
    />
  );
}

export function V4SageTile({ className = "" }: ShapeProps) {
  return (
    <div
      aria-hidden
      className={cn(
        "v4-site-jiggle rounded-[26px] border-2 border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)]",
        className,
      )}
    />
  );
}

export function V4InkStar({
  className = "",
  tone = "ink",
  filled = false,
  motion = true,
}: ShapeProps & { tone?: "ink" | "paper"; filled?: boolean; motion?: boolean }) {
  const color =
    tone === "paper" ? "text-[color:var(--v4-ground)]" : "text-[color:var(--v4-ink)]";
  return (
    <svg
      aria-hidden
      viewBox="0 0 60 60"
      fill="none"
      className={cn(motion && "v4-site-spin", color, className)}
    >
      <path
        d="M30 6 L34 24 L52 28 L34 33 L30 52 L26 33 L8 28 L26 24 Z"
        fill={filled ? "var(--v4-ground)" : "none"}
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function V4HandDrawnArrow({ className = "" }: ShapeProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 90"
      fill="none"
      className={`text-[color:var(--v4-ink)] ${className}`}
    >
      <path
        className="v4-site-draw"
        d="M8 70 C 30 20, 70 10, 104 22"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        className="v4-site-draw"
        d="M92 10 L106 22 L90 32"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Line drawing of a shelf. It does not move. The peach circle behind it does. */
export function V4ShelfDrawing({ className = "" }: ShapeProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 260 200"
      fill="none"
      className={`text-[color:var(--v4-ink)] ${className}`}
    >
      <g
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M30 170 V 50 H 70 V 170" />
        <path d="M78 170 V 30 H 112 V 170" />
        <path d="M120 170 L 150 60 L 182 70 L 152 178" />
        <path d="M190 170 V 80 H 226 V 170" />
        <path d="M14 172 H 246" />
        <path d="M40 70 H 60" />
        <path d="M86 50 H 104" />
      </g>
    </svg>
  );
}

export function V4SquiggleUnderline({ className = "" }: ShapeProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 420 30"
      fill="none"
      preserveAspectRatio="none"
      className={`text-[color:var(--v4-ink)] ${className}`}
    >
      <path
        className="v4-site-draw"
        d="M4 20 C 80 6, 160 4, 240 12 S 380 24, 416 8"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
