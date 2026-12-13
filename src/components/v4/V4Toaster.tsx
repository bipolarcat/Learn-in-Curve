"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { useMediaQuery } from "usehooks-ts";

/** Bottom on phones, bottom-right on desktop. Styled via `.v4-toast`. */
export function V4Toaster() {
  const [ready, setReady] = useState(false);
  const isDesktop = useMediaQuery("(min-width: 768px)");

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready) return null;

  return (
    <Toaster
      id="v4-shell"
      position={isDesktop ? "bottom-right" : "bottom-center"}
      visibleToasts={3}
      gap={8}
      toastOptions={{ unstyled: true }}
    />
  );
}
