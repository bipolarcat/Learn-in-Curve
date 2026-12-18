declare module "next/dist/client/components/app-router-instance" {
  export function getCurrentAppRouterState(): {
    prefetchCache?: Map<
      string,
      { kind: string; data: Promise<unknown> | unknown }
    >;
  } | null;
}
