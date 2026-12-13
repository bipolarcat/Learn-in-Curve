"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname } from "next/navigation";

type NavPendingContextValue = {
  pendingHref: string | null;
  setPendingHref: (href: string | null) => void;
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
  const [pendingHref, setPendingHrefState] = useState<string | null>(null);

  useEffect(() => {
    setPendingHrefState(null);
  }, [pathname]);

  const setPendingHref = useCallback((href: string | null) => {
    setPendingHrefState(href);
  }, []);

  return (
    <NavPendingContext.Provider value={{ pendingHref, setPendingHref }}>
      {children}
    </NavPendingContext.Provider>
  );
}

export function useNavPending(): NavPendingContextValue {
  return useContext(NavPendingContext);
}
