/**
 * User-facing copy for auth failures that arrive as a `?error=` query param.
 *
 * Why this exists (LIC-120): `/auth/callback` already redirected to
 * `/auth/sign-in?error=oauth` when a code exchange failed - but the sign-in page
 * ignored the param entirely. The user clicked "Confirm your email", landed on a
 * form that cheerfully said "Welcome back", and had no idea anything had gone
 * wrong. A silent failure is a bug you find from a customer instead of a log.
 *
 * Keys are deliberately coarse and non-specific: they end up in a URL the user
 * can see and edit, so they must not leak whether an address exists, whether a
 * token was valid, or anything else that would help enumerate accounts.
 */
export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth: "We couldn't finish signing you in. Please try again.",
  confirm:
    "That confirmation link did not work. It may have expired or already been used. Sign in below, or sign up again to get a new one.",
  expired:
    "That link has expired. Sign up again and we'll send you a fresh one.",
};

const PASSWORD_UPDATE_FALLBACK =
  "We couldn't update your password. Please try again, or request a new reset link.";

/**
 * Maps a raw `?error=` value to display copy. Unknown values return null so a
 * user pasting `?error=<anything>` can't inject arbitrary text into the page.
 */
export function getAuthErrorMessage(
  value: string | string[] | null | undefined,
): string | null {
  if (typeof value !== "string") return null;
  return AUTH_ERROR_MESSAGES[value] ?? null;
}

/**
 * Maps Supabase `updateUser({ password })` failures to safe UI copy.
 * Never surface raw provider strings - they vary and can confuse users.
 */
export function getPasswordUpdateErrorMessage(error: {
  message?: string;
  code?: string;
}): string {
  const reason = getAuthFailureReason(error);
  if (reason === "same_password") {
    return "Choose a password you haven't used before.";
  }
  if (reason === "weak_password") {
    return "That password is too short or too weak. Try a longer one.";
  }
  if (reason === "session_expired") {
    return "This reset link has expired or has already been used. Request a new one.";
  }
  return PASSWORD_UPDATE_FALLBACK;
}

/**
 * Coarse failure codes for analytics - never the raw Supabase message.
 */
export function getAuthFailureReason(error: {
  message?: string;
  code?: string;
}): string {
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();

  if (
    code === "same_password" ||
    message.includes("different from the old password") ||
    message.includes("should be different")
  ) {
    return "same_password";
  }
  if (
    code === "weak_password" ||
    message.includes("at least") ||
    message.includes("too short") ||
    message.includes("weak")
  ) {
    return "weak_password";
  }
  if (
    code === "session_not_found" ||
    message.includes("session") ||
    message.includes("not authenticated") ||
    message.includes("jwt")
  ) {
    return "session_expired";
  }
  if (
    code === "invalid_credentials" ||
    message.includes("invalid login") ||
    message.includes("invalid credentials")
  ) {
    return "invalid_credentials";
  }
  if (
    code === "user_already_exists" ||
    message.includes("already registered") ||
    message.includes("already been registered")
  ) {
    return "already_registered";
  }
  if (
    code === "email_address_invalid" ||
    code === "validation_failed" ||
    message.includes("invalid recipient") ||
    (message.includes("email") && message.includes("invalid")) ||
    message.includes("unable to validate email")
  ) {
    return "invalid_email";
  }
  if (
    code === "over_email_send_rate_limit" ||
    message.includes("rate") ||
    code.includes("rate")
  ) {
    return "rate_limited";
  }
  if (message.includes("confirm") || message.includes("email not confirmed")) {
    return "email_unconfirmed";
  }
  return "unknown";
}

/**
 * Sign-in and sign-up copy. Does not say whether an email is registered
 * except when Supabase already says the address is taken on sign-up.
 */
export function getEmailAuthErrorMessage(
  error: { message?: string; code?: string },
  mode: "sign-in" | "sign-up",
): { text: string; suggestGoogle: boolean } {
  const reason = getAuthFailureReason(error);
  if (mode === "sign-in" && reason === "invalid_credentials") {
    return {
      text: "That email and password do not match. If you signed up with Google, use Google instead.",
      suggestGoogle: true,
    };
  }
  if (reason === "email_unconfirmed") {
    return {
      text: "Confirm your email before you sign in. Open the link we sent, then try again.",
      suggestGoogle: false,
    };
  }
  if (mode === "sign-up" && reason === "already_registered") {
    return {
      text: "That email already has an account. Sign in, or reset your password if you have forgotten it. If you joined with Google, use Google.",
      suggestGoogle: true,
    };
  }
  if (reason === "invalid_email") {
    return {
      text: "That email address does not look right. Check it, for example name@gmail.com.",
      suggestGoogle: false,
    };
  }
  if (reason === "weak_password") {
    return {
      text: "That password is too short. Use at least 6 characters.",
      suggestGoogle: false,
    };
  }
  if (reason === "rate_limited") {
    const seconds = parseEmailRateLimitSeconds(error.message);
    return {
      text: getEmailRateLimitMessage(seconds),
      suggestGoogle: false,
    };
  }
  if (mode === "sign-up") {
    return {
      text: "We could not create your account. Try again.",
      suggestGoogle: false,
    };
  }
  return {
    text: "We could not sign you in. Try again.",
    suggestGoogle: false,
  };
}

/**
 * Seconds until Supabase will accept another auth email.
 * Message shape: "For security purposes, you can only request this after N seconds."
 * Falls back to 60 when the number is missing or unparseable (LIC-234).
 */
export function parseEmailRateLimitSeconds(
  message: string | null | undefined,
): number {
  if (!message) return 60;
  const match = message.match(/after\s+(\d+)\s+seconds?/i);
  if (!match) return 60;
  const n = Number.parseInt(match[1], 10);
  if (!Number.isFinite(n) || n <= 0) return 60;
  return n;
}

/** Plain countdown copy shown while the email send cooldown is active. */
export function getEmailRateLimitMessage(seconds: number): string {
  const safe = Math.max(1, Math.floor(seconds));
  return `We've just sent you an email. You can ask for another in ${safe}s.`;
}

/**
 * Prefer Supabase `over_email_send_rate_limit` / HTTP 429; fall back to the
 * coarse `rate_limited` reason from getAuthFailureReason.
 */
export function isEmailSendRateLimited(error: {
  message?: string;
  code?: string;
  status?: number;
}): boolean {
  const code = (error.code ?? "").toLowerCase();
  if (code === "over_email_send_rate_limit") return true;
  if (error.status === 429) return true;
  return getAuthFailureReason(error) === "rate_limited";
}

/**
 * Cheap client-side shape check: something@something.tld. Not full RFC 5322,
 * just enough to catch the common typo (gmailcom) before Supabase tries to
 * send a confirmation email and fails with a generic 500.
 */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(value.trim());
}

/**
 * Supabase signUp() with "Confirm email" on does NOT return an error when the
 * address is already registered. To avoid account enumeration it returns a
 * fake user whose `identities` array is empty, and sends no email. LIC chooses
 * to tell the user (low-sensitivity product; a stuck "check your inbox" screen
 * costs more than the enumeration risk). Decided 2026-11-14.
 */
export function isRepeatSignup(
  user: { identities?: unknown[] | null } | null | undefined,
): boolean {
  return Array.isArray(user?.identities) && user.identities.length === 0;
}
