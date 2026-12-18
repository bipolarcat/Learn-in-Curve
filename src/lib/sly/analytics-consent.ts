/**
 * Consent gate for the seven Sly events (LIC-250).
 * Other product events stay as they are. These do not fire unless
 * analytics consent is granted. No message text is ever a property.
 */

import type { ConsentState } from "@/lib/analytics/consent";

export function slyEventsAllowed(consent: ConsentState): boolean {
  return consent === "granted";
}
