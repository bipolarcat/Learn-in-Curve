"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useV4Flags } from "@/components/v4/V4FlagContext";
import { offerWeakestSession } from "@/lib/sly/weakest-session-actions";
import { WEAKEST_SESSION_HREF } from "@/lib/sly/weakest-session";
import { v4BtnPrimary } from "@/lib/v4/ui";

/** Shown only when v4_sly is on and the learner already has Sly. */
export function StartWithSlyLink({ className }: { className?: string }) {
  const { v4Sly } = useV4Flags();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!v4Sly) return;
    let live = true;
    void offerWeakestSession().then((offered) => {
      if (live) setShow(offered);
    });
    return () => {
      live = false;
    };
  }, [v4Sly]);

  if (!show) return null;
  return (
    <Link
      href={WEAKEST_SESSION_HREF}
      className={className ?? `${v4BtnPrimary} w-full`}
      data-sly-start=""
    >
      Start with Sly
    </Link>
  );
}
