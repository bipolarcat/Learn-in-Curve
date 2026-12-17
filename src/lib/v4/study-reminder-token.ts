import { randomBytes, timingSafeEqual } from "node:crypto";

export function newReminderToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Bearer token check for the reminder cron route. */
export function cronSecretMatches(
  header: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || !header) return false;
  const expected = `Bearer ${secret}`;
  const got = Buffer.from(header);
  const want = Buffer.from(expected);
  if (got.length !== want.length) return false;
  return timingSafeEqual(got, want);
}
