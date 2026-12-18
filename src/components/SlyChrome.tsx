import {
  forwardRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { conversationSurface } from "@/components/ui/semantic";
import styles from "@/components/SlyChrome.module.css";

type SlyPanelShellProps = HTMLAttributes<HTMLElement> & {
  label: string;
  children: ReactNode;
  /** LIC-276 Claude-style look. Classic cream panel when false. */
  v4Chat?: boolean;
  /** Full-page Sly tab instead of the docked edge sheet. */
  v4Page?: boolean;
};

export const SlyPanelShell = forwardRef<HTMLElement, SlyPanelShellProps>(
  function SlyPanelShell(
    { label, children, className = "", v4Chat = false, v4Page = false, ...props },
    ref,
  ) {
    return (
      <aside
        ref={ref}
        role={v4Page ? "region" : "dialog"}
        aria-modal={v4Page ? undefined : true}
        aria-label={label}
        className={`${styles.panel} ${conversationSurface} ${
          v4Page
            ? `${styles.v4PageShell} flex flex-col overflow-hidden`
            : "fixed inset-x-0 bottom-0 z-50 flex h-[min(92vh,720px)] w-full flex-col rounded-t-2xl border-b-0 md:inset-y-0 md:right-0 md:left-auto md:h-full md:max-w-[440px] md:rounded-none md:border-b md:border-l md:border-r-0 md:border-t-0"
        } ${v4Chat ? styles.v4Panel : ""} ${className}`}
        {...props}
      >
        {children}
      </aside>
    );
  },
);

export function SlyPanelHeader({
  children,
  className = "",
  v4Chat = false,
}: {
  children: ReactNode;
  className?: string;
  v4Chat?: boolean;
}) {
  return (
    <header
      className={`${styles.header} relative z-20 flex shrink-0 items-center gap-2.5 px-3 py-2.5 ${
        v4Chat ? `${styles.v4Header} text-[color:var(--v4-ink,#1E1713)]` : "text-paper"
      } ${className}`}
    >
      {children}
    </header>
  );
}

export { styles as slyChromeStyles };
