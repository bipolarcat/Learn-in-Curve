"use client";

import { AuthCheckInbox } from "@/components/AuthCheckInbox";

/** Client wrapper so AuthCheckInbox can receive a no-op handler in the lab. */
export function PostConfirmInboxPreview({ nextPath }: { nextPath: string }) {
  return (
    <AuthCheckInbox
      email="you@example.com"
      variant="saas"
      nextPath={nextPath}
      onUseDifferentEmail={() => undefined}
    />
  );
}
