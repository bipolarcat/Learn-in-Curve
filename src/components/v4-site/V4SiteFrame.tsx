import type { ReactNode } from "react";

/** Ground page for the public redesign. Tokens apply only inside this frame. */
export function V4SiteFrame({ children }: { children: ReactNode }) {
  return (
    <div
      data-v4-site
      className="bg-[color:var(--v4-ground)] font-v4-body text-[color:var(--v4-ink)]"
    >
      {children}
    </div>
  );
}
