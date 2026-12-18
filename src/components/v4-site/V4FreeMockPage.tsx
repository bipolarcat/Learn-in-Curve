import type { ReactNode } from "react";
import { V4FreeMockChrome } from "@/components/v4-site/V4FreeMockChrome";
import type { FreeMockExamConfig } from "@/lib/free-mock/config";

export function V4FreeMockPage({
  config,
  children,
}: {
  config: FreeMockExamConfig;
  children: ReactNode;
}) {
  return <V4FreeMockChrome config={config}>{children}</V4FreeMockChrome>;
}
