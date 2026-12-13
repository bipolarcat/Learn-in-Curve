"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { useMediaQuery } from "usehooks-ts";
import { useV4PortalContainer } from "@/components/v4/v4-portal";

/** Bottom on phones, bottom-right on desktop. Styled via `.v4-toast`. */
export function V4Toaster() {
  const [ready, setReady] = useState(false);
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const portal = useV4PortalContainer();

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
      className="!z-[90]"
      style={portal ? { position: "fixed", zIndex: 90 } : undefined}
      toastOptions={{ unstyled: true, className: "v4-toast" }}
    />
  );
}
