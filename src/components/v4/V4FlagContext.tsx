"use client";

import { createContext, useContext } from "react";

export type V4FlagContextValue = {
  v4App: boolean;
  v4Mock: boolean;
  v4Sly: boolean;
  v4Site: boolean;
};

const V4FlagContext = createContext<V4FlagContextValue>({
  v4App: false,
  v4Mock: false,
  v4Sly: false,
  v4Site: false,
});

export function V4FlagProvider({
  value,
  children,
}: {
  value: V4FlagContextValue;
  children: React.ReactNode;
}) {
  return (
    <V4FlagContext.Provider value={value}>{children}</V4FlagContext.Provider>
  );
}

export function useV4Flags(): V4FlagContextValue {
  return useContext(V4FlagContext);
}
