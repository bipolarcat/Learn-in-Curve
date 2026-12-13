"use client";

import { useEffect } from "react";
import { setAnalyticsPersonProperties } from "@/lib/analytics/events";

/** Sends `v4_app` / `v4_mock` person properties once flags are known. */
export function V4AnalyticsPerson({
  v4App,
  v4Mock,
}: {
  v4App: boolean;
  v4Mock: boolean;
}) {
  useEffect(() => {
    setAnalyticsPersonProperties({
      v4_app: v4App,
      v4_mock: v4Mock,
    });
  }, [v4App, v4Mock]);

  return null;
}
