import type { ReactNode } from "react";
import type { Components } from "react-markdown";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { V4SageTile } from "@/components/v4-site/shapes";
import { V4SiteFrame } from "@/components/v4-site/V4SiteFrame";
import { v4SiteLinks } from "@/components/v4-site/links";
import type { LegalSection } from "@/lib/v4/legal-doc";

const pad = "px-[clamp(20px,5vw,80px)]";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--v4-orange)] focus-visible:ring-offset-2";

const tabs = [
  { key: "terms", href: v4SiteLinks.terms, label: "Terms" },
  { key: "privacy", href: v4SiteLinks.privacy, label: "Privacy" },
  { key: "cookies", href: v4SiteLinks.cookies, label: "Cookies" },
  { key: "contact", href: v4SiteLinks.contact, label: "Contact" },
] as const;

export type V4LegalTab = (typeof tabs)[number]["key"];

type V4LegalProps = {
  active: V4LegalTab;
  title: string;
  updated: string | null;
  sections: LegalSection[];
  children: ReactNode;
};

export function V4Legal({
  active,
  title,
  updated,
  sections,
  children,
}: V4LegalProps) {
  return (
    <V4SiteFrame>
      <section className={`relative mx-auto max-w-[1280px] pb-12 pt-10 ${pad}`}>
        <V4SageTile className="absolute right-[clamp(20px,5vw,80px)] top-5 size-[110px] rotate-[10deg] sm:size-[150px]" />
        <div className="relative mb-6 flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const on = tab.key === active;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] border-[color:var(--v4-ink)] px-[18px] py-2.5 text-[15px] font-semibold no-underline ${focusRing} ${
                  on
                    ? "bg-[color:var(--v4-ink)] text-white"
                    : "bg-white text-[color:var(--v4-ink)]"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
        <h1 className="relative m-0 font-v4-display text-[clamp(40px,4.6vw,60px)] font-extrabold leading-none tracking-[-0.04em]">
          {title}
        </h1>
        {updated ? (
          <p className="relative m-0 mt-3.5 text-[15px] text-[color:var(--v4-ink-secondary)]">
            Last updated {updated}
          </p>
        ) : null}
      </section>

      <section
        className={`mx-auto flex max-w-[1280px] flex-wrap items-start gap-14 pb-24 ${pad}`}
      >
        {sections.length > 0 ? (
          <nav
            aria-label="On this page"
            className="flex min-w-[min(100%,240px)] flex-[0_1_240px] flex-col gap-3 border-l-[3px] border-[color:var(--v4-ink)] pl-[18px] text-[15px] lg:sticky lg:top-6"
          >
            <span className="font-semibold">On this page</span>
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className={`text-[color:var(--v4-ink)] no-underline hover:text-[color:var(--v4-action)] ${
                  section.depth === 3 ? "pl-3" : ""
                } ${focusRing}`}
              >
                {section.label}
              </a>
            ))}
          </nav>
        ) : null}
        <div className="min-w-[min(100%,320px)] max-w-[720px] flex-1 basis-[560px]">
          {children}
        </div>
      </section>
    </V4SiteFrame>
  );
}

const wide: Components = {
  table: ({ children, node: _node, ...props }) => (
    <div className="markdown-wide-artifact" role="region" aria-label="Scrollable table">
      <div className="markdown-table-shell">
        <table {...props}>{children}</table>
      </div>
    </div>
  ),
  pre: ({ children, node: _node, ...props }) => (
    <div className="markdown-wide-artifact" role="region" aria-label="Scrollable code block">
      <pre {...props}>{children}</pre>
    </div>
  ),
};

export function V4LegalBody({
  body,
  sections,
}: {
  body: string;
  sections: LegalSection[];
}) {
  let cursor = 0;
  function take(depth: 2 | 3): string | undefined {
    const next = sections[cursor];
    if (!next || next.depth !== depth) return undefined;
    cursor += 1;
    return next.id;
  }

  const components: Components = {
    ...wide,
    h2: ({ children, node: _node, ...props }) => (
      <h2 id={take(2)} className="scroll-mt-6" {...props}>
        {children}
      </h2>
    ),
    h3: ({ children, node: _node, ...props }) => (
      <h3 id={take(3)} className="scroll-mt-6" {...props}>
        {children}
      </h3>
    ),
  };

  return (
    <article className="v4-legal-prose pmq-markdown text-[17px] leading-[1.75] text-[color:var(--v4-ink)]">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {body}
      </ReactMarkdown>
    </article>
  );
}
