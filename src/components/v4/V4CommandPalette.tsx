"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useNavPending } from "@/components/v4/nav-pending";
import {
  buildV4Palette,
  filterV4Palette,
  v4CourseKind,
  type V4PaletteItem,
} from "@/lib/v4/command-palette";
import { writeV4LastNavHrefClient } from "@/lib/v4/last-nav";
import { v4Focus, v4Press } from "@/lib/v4/ui";

const GROUP_LABEL: Record<V4PaletteItem["group"], string> = {
  ask: "Sly",
  tab: "Tabs",
  lo: "Lessons",
};

export function V4CommandPalette({
  activeSlug,
}: {
  activeSlug: string | null;
}) {
  const router = useRouter();
  const { setPendingHref } = useNavPending();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const openRef = useRef(false);
  const closingRef = useRef(false);
  openRef.current = open;
  closingRef.current = closing;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const titleId = useId();

  const items = useMemo(
    () => buildV4Palette(v4CourseKind(activeSlug)),
    [activeSlug],
  );
  const shown = useMemo(() => filterV4Palette(items, query), [items, query]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.shiftKey || event.repeat) return;
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (openRef.current) {
        if (!closingRef.current) setClosing(true);
        return;
      }
      setQuery("");
      setActive(0);
      setClosing(false);
      setOpen(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!closing) return;
    const id = window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 320);
    return () => window.clearTimeout(id);
  }, [closing]);

  useEffect(() => {
    if (!open) return;
    const item = shown[active];
    if (!item) return;
    document.getElementById(`${listId}-${item.id}`)?.scrollIntoView({
      block: "nearest",
    });
  }, [open, active, shown, listId]);

  useEffect(() => {
    setActive(0);
  }, [query, activeSlug]);

  if (!open) return null;

  const current = shown[active] ?? null;

  function close() {
    setClosing(true);
  }

  function finishClose(event: React.AnimationEvent<HTMLDivElement>) {
    if (!closing) return;
    if (event.target !== event.currentTarget) return;
    setOpen(false);
    setClosing(false);
  }

  function go(item: V4PaletteItem) {
    writeV4LastNavHrefClient(item.href);
    setPendingHref(item.href);
    router.push(item.href);
    close();
  }

  function onListKey(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(shown.length - 1, index + 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(0, index - 1));
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setActive(Math.max(0, shown.length - 1));
      return;
    }
    if (event.key === "Enter" && current) {
      event.preventDefault();
      go(current);
    }
  }

  let lastGroup: V4PaletteItem["group"] | null = null;

  return (
    <div
      className="v4-fade-in fixed inset-0 z-[90] flex items-start justify-center bg-[color:color-mix(in_srgb,var(--v4-ink)_28%,transparent)] px-4 pt-[12vh]"
      onMouseDown={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`${closing ? "v4-panel-out" : "v4-menu-in"} w-full max-w-lg overflow-hidden rounded-[var(--v4-radius-card)] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-ground)]`}
        onAnimationEnd={finishClose}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={onListKey}
      >
        <h2 id={titleId} className="sr-only">
          Jump to
        </h2>
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Jump to a lesson, a tab, or Sly"
          aria-controls={listId}
          aria-activedescendant={current ? `${listId}-${current.id}` : undefined}
          aria-autocomplete="list"
          className={`w-full border-b border-[color:var(--v4-sage-line)] bg-transparent px-4 py-3 text-base text-[color:var(--v4-ink)] outline-none placeholder:text-[color:var(--v4-ink-secondary)] ${v4Focus}`}
        />
        <ul
          id={listId}
          role="listbox"
          aria-label="Matches"
          className="max-h-80 overflow-y-auto p-2"
        >
          {shown.length === 0 ? (
            <li className="px-3 py-3 text-sm text-[color:var(--v4-ink-secondary)]">
              No matches
            </li>
          ) : (
            shown.map((item, index) => {
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const selected = index === active;
              return (
                <li key={item.id} role="presentation">
                  {showGroup ? (
                    <p className="px-3 pb-1 pt-2 text-xs font-semibold text-[color:var(--v4-ink-secondary)]">
                      {GROUP_LABEL[item.group]}
                    </p>
                  ) : null}
                  <button
                    id={`${listId}-${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`flex min-h-11 w-full items-center rounded-[var(--v4-radius-button)] px-3 text-left text-sm ${v4Press} ${v4Focus} ${
                      selected
                        ? "bg-[color:var(--v4-sage)] font-semibold text-[color:var(--v4-green)]"
                        : "text-[color:var(--v4-ink)]"
                    }`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(item)}
                  >
                    {item.label}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
