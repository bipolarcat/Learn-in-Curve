"use client";

import { createContext, useContext, useState } from "react";

const V4PortalContext = createContext<HTMLElement | null>(null);

/** Mount overlays inside `[data-v4]` so tokens and z-index apply. */
export function V4PortalTarget({ children }: { children?: React.ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);

  return (
    <V4PortalContext.Provider value={el}>
      <div className="contents">
        {children}
        <div
          ref={setEl}
          id="v4-portal-root"
          className="pointer-events-none fixed inset-0 z-[80] [&>*]:pointer-events-auto"
        />
      </div>
    </V4PortalContext.Provider>
  );
}

export function useV4PortalContainer(): HTMLElement | null {
  return useContext(V4PortalContext);
}
