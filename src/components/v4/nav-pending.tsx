"use client";

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useOptimistic,
} from "react";
import { usePathname } from "next/navigation";

type NavPendingContextValue = {
  pendingHref: string | null;
  setPendingHref: (href: string) => void;
};

const NavPendingContext = createContext<NavPendingContextValue>({
  pendingHref: null,
  setPendingHref: () => {},
});

export function NavPendingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [optimisticHref, setOptimisticHref] = useOptimistic(pathname);
  const pendingHref =
    optimisticHref && optimisticHref !== pathname ? optimisticHref : null;

  const setPendingHref = useCallback(
    (href: string) => {
      startTransition(() => {
        setOptimisticHref(href);
      });
    },
    [setOptimisticHref],
  );

  return (
    <NavPendingContext.Provider value={{ pendingHref, setPendingHref }}>
      {children}
    </NavPendingContext.Provider>
  );
}

export function useNavPending(): NavPendingContextValue {
  return useContext(NavPendingContext);
}
