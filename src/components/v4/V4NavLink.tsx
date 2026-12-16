"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  V4_NAV_ICON_SIZE,
  V4_NAV_ICON_STROKE,
  V4_NAV_ICON_STROKE_ACTIVE,
  isV4NavActive,
  type V4NavItem,
} from "@/components/v4/nav-items";
import { useNavPending } from "@/components/v4/nav-pending";
import { writeV4LastNavHrefClient } from "@/lib/v4/last-nav";
import { v4Focus, v4Press } from "@/lib/v4/ui";

export function V4NavLink({
  item,
  variant,
  iconOnly = false,
}: {
  item: V4NavItem;
  variant: "tab" | "rail";
  iconOnly?: boolean;
}) {
  const pathname = usePathname();
  const { setPendingHref } = useNavPending();

  return (
    <Link
      href={item.href}
      prefetch
      onClick={() => {
        if (item.id !== "sly") writeV4LastNavHrefClient(item.href);
        if (item.href !== pathname) setPendingHref(item.href);
      }}
      className={variant === "rail" ? "block" : undefined}
    >
      <V4NavLinkFace
        item={item}
        variant={variant}
        pathname={pathname}
        iconOnly={iconOnly}
      />
    </Link>
  );
}

function V4NavLinkFace({
  item,
  variant,
  pathname,
  iconOnly,
}: {
  item: V4NavItem;
  variant: "tab" | "rail";
  pathname: string | null;
  iconOnly: boolean;
}) {
  const { pending } = useLinkStatus();
  const { pendingHref } = useNavPending();
  const pathActive = isV4NavActive(pathname, item.id);
  const thisPending = pending || isV4NavActive(pendingHref, item.id);
  const active = thisPending || (!pendingHref && pathActive);
  const Icon = item.icon;
  const isSlyTab = variant === "tab" && item.id === "sly";

  return (
    <span
      aria-current={active ? "page" : undefined}
      className={
        variant === "rail"
          ? `flex min-h-11 items-center rounded-[var(--v4-radius-button)] text-sm font-semibold ${v4Press} ${v4Focus} ${
              iconOnly ? "size-11 justify-center" : "gap-2.5 px-3"
            } ${
              active
                ? "bg-[color:var(--v4-ground)] text-[color:var(--v4-green)]"
                : "text-[color:var(--v4-ink)] hover:bg-[color:color-mix(in_srgb,var(--v4-ground)_70%,transparent)]"
            }`
          : `flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 px-1 py-1 text-[11px] font-semibold ${v4Press} ${v4Focus} ${
              active
                ? "text-[color:var(--v4-green)]"
                : "text-[color:var(--v4-ink-secondary)]"
            }`
      }
    >
      {isSlyTab ? (
        <span
          className={`-mt-5 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[color:var(--v4-ground)] shadow-[var(--v4-shadow-soft)] ${
            active
              ? "bg-[color:var(--v4-green)] text-[color:var(--v4-ground)]"
              : "bg-[color:var(--v4-sage)] text-[color:var(--v4-ink)]"
          }`}
        >
          <Icon
            width={V4_NAV_ICON_SIZE}
            height={V4_NAV_ICON_SIZE}
            strokeWidth={active ? V4_NAV_ICON_STROKE_ACTIVE : V4_NAV_ICON_STROKE}
            fill={active ? "currentColor" : "none"}
            aria-hidden
          />
        </span>
      ) : (
        <Icon
          width={V4_NAV_ICON_SIZE}
          height={V4_NAV_ICON_SIZE}
          strokeWidth={active ? V4_NAV_ICON_STROKE_ACTIVE : V4_NAV_ICON_STROKE}
          fill={active ? "currentColor" : "none"}
          className="shrink-0"
          aria-hidden
        />
      )}
      <span
        className={
          iconOnly ? "sr-only" : isSlyTab ? "mt-0.5" : undefined
        }
      >
        {item.label}
      </span>
    </span>
  );
}
