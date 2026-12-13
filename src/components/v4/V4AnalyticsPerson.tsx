"use client";

import { useEffect } from "react";
import { setAnalyticsPersonProperties } from "@/lib/analytics/events";
import { useV4Flags } from "@/components/v4/V4FlagContext";

/** Sends `v4_app` / `v4_mock` person properties once flags are known. */
export function V4AnalyticsPerson() {
  const { v4App, v4Mock } = useV4Flags();

  useEffect(() => {
    setAnalyticsPersonProperties({
      v4_app: v4App,
      v4_mock: v4Mock,
    });
  }, [v4App, v4Mock]);

  return null;
}
