"use client";

import { toast } from "sonner";

/** v4-styled sonner toast. Mount `V4Toaster` inside the shell. */
export function v4Toast(message: string): void {
  toast(message, {
    className: "v4-toast",
    duration: 2400,
    toasterId: "v4-shell",
  });
}
