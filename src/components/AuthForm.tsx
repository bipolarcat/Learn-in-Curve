"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { authHrefWithNext, getSafeNextPath } from "@/lib/auth-next";
import { createClient } from "@/lib/supabase/client";
import { getCanonicalOrigin } from "@/lib/site-url";
import {
  clearLastAuthMethod,
  forgetLastGoogleEmail,
  markHasAccount,
  readLastAuthMethod,
  readLastGoogleEmail,
  writeLastAuthMethod,
  type LastAuthMethod,
} from "@/lib/auth-hints";
import { syncThemeCookieFromProfile } from "@/lib/profile-actions";
import {
  getAuthFailureReason,
  getEmailAuthErrorMessage,
  getEmailRateLimitMessage,
  isEmailSendRateLimited,
  isRepeatSignup,
  looksLikeEmail,
  parseEmailRateLimitSeconds,
} from "@/lib/auth-errors";
import {
  clearAuthNextCookie,
  writeAuthNextCookie,
} from "@/lib/auth-return";
import {
  trackSignInFailed,
  trackSignUpFailed,
  trackSignedIn,
  trackSignedUp,
} from "@/lib/analytics/events";
import { AuthCheckInbox } from "@/components/AuthCheckInbox";
import {
  AuthEmailMethods,
  type EmailAuthMode,
} from "@/components/AuthEmailMethods";
import {
  formActionPrimary,
  formActionSecondary,
} from "@/components/ui/semantic";
import { Spinner } from "@/components/ui/spinner";
import { showToast } from "@/components/ui/toast";
import { resolveConfirmedContinuePath } from "@/lib/auth-actions";
import styles from "@/components/AuthForm.module.css";

const TERMS_REQUIRED_COPY =
  "Please agree to the Terms and Privacy Policy to continue.";

/** Signup terms gate - full-width paper alert with a short attention pulse. */
function TermsAgreementAlert({ message }: { message: string }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 6, scale: 0.97 }}
      animate={
        reduceMotion
          ? { opacity: 1 }
          : {
              opacity: 1,
              y: 0,
              scale: 1,
              boxShadow: [
                "0 1px 2px rgb(var(--ink-rgb) / 0.06), 0 0 0 0 rgb(var(--orange-rgb) / 0)",
                "0 1px 2px rgb(var(--ink-rgb) / 0.06), 0 0 0 4px rgb(var(--orange-rgb) / 0.22)",
                "0 1px 2px rgb(var(--ink-rgb) / 0.06), 0 8px 22px rgb(var(--ink-rgb) / 0.1), 0 0 0 0 rgb(var(--orange-rgb) / 0)",
              ],
            }
      }
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
      transition={{
        duration: reduceMotion ? 0.12 : 0.28,
        ease: [0.22, 1, 0.36, 1],
        boxShadow: reduceMotion
          ? undefined
          : {
              duration: 0.9,
              ease: [0.22, 1, 0.36, 1],
              times: [0, 0.35, 1],
            },
      }}
      id="terms-error"
      role="alert"
      className="mt-2.5 flex w-full items-start gap-2.5 rounded-xl border border-orange/45 bg-orange/[0.09] px-3 py-2.5 dark:border-orange/40 dark:bg-orange/[0.14]"
    >
      <span className="relative mt-0.5 inline-flex size-5 shrink-0 items-center justify-center">
        {!reduceMotion ? (
          <span
            className="absolute inset-0 rounded-full bg-orange/25 animate-ping"
            aria-hidden
          />
        ) : null}
        <AlertTriangle
          className="relative size-4 text-orange"
          strokeWidth={2.5}
          aria-hidden
        />
      </span>
      <p className="min-w-0 flex-1 font-body text-[13px] font-semibold leading-snug tracking-tight text-ink text-pretty">
        {message}
      </p>
    </motion.div>
  );
}

type AuthFormProps = {
  mode: "sign-in" | "sign-up";
  nextPath: string;
  /** Soft SaaS chrome for auth pages; default keeps stamp/ticket look elsewhere. */
  variant?: "default" | "saas";
  /**
   * Public-site skin (LIC-260). Same handlers as saas. Email code stays first.
   */
  appearance?: "v4";
  /**
   * Copy for a failure that happened BEFORE this form rendered - a dead
   * confirmation link or a failed OAuth exchange, arriving as `?error=`.
   * Seeded into the same message slot as inline validation so there is exactly
   * one place errors appear. See src/lib/auth-errors.ts and LIC-120.
   */
  initialError?: string | null;
  className?: string;
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 shrink-0">
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.1 3.57-5.17 3.57-8.81Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3.01c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.72-4.96H1.29v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27a7.2 7.2 0 0 1 0-4.54v-3.1H1.29a12 12 0 0 0 0 10.74l3.99-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.6 4.59 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.29 6.63l3.99 3.1C6.22 6.88 8.87 4.77 12 4.77Z"
      />
    </svg>
  );
}

/**
 * Quiet “Last used” cue - sibling of the CTA (not inside <button>: WebKit
 * ignores absolute positioning on button descendants). All visual props are
 * inline so iOS text inflation / missing utility classes can’t restyle it
 * differently from desktop.
 */
function LastUsedPill({
  tone = "ink",
}: {
  tone?: "ink" | "on-action";
}) {
  const onAction = tone === "on-action";
  return (
    <span
      aria-hidden
      style={{
        position: "absolute",
        top: 7,
        right: 7,
        zIndex: 2,
        boxSizing: "border-box",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        height: 16,
        maxHeight: 16,
        padding: "0 6px",
        borderRadius: 999,
        fontSize: 10,
        fontWeight: 600,
        lineHeight: 1,
        letterSpacing: "0.03em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
        pointerEvents: "none",
        WebkitTextSizeAdjust: "100%",
        transform: "scale(0.78)",
        transformOrigin: "top right",
        background: onAction
          ? "rgba(255, 255, 255, 0.28)"
          : "rgba(28, 25, 23, 0.08)",
        color: onAction
          ? "rgba(255, 255, 255, 0.95)"
          : "rgba(28, 25, 23, 0.55)",
      }}
    >
      Last used
    </span>
  );
}

export function AuthForm({
  mode,
  nextPath,
  variant = "default",
  appearance,
  initialError = null,
  className = "",
}: AuthFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const termsCheckboxRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailAuthMode, setEmailAuthMode] = useState<EmailAuthMode>("otp");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  /** Seconds left before Resend / Send code is allowed again (LIC-234). */
  const [otpCooldownSeconds, setOtpCooldownSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(initialError);
  const [suggestGoogle, setSuggestGoogle] = useState(false);
  const [isError, setIsError] = useState(Boolean(initialError));
  const [agreed, setAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);
  /**
   * Last Google account used on this device, passed to Google as a login_hint so
   * returning users skip the account chooser. Read in an effect rather than at
   * render time: it comes from document.cookie, which doesn't exist during SSR,
   * so reading it inline would cause a hydration mismatch.
   */
  const [googleHint, setGoogleHint] = useState<string | null>(null);
  /** Which method this device signed in with last - pill on that control. */
  const [lastMethod, setLastMethod] = useState<LastAuthMethod | null>(null);
  /** Sign-up succeeded but email confirmation required - show check-inbox card. */
  const [awaitingConfirmEmail, setAwaitingConfirmEmail] = useState<
    string | null
  >(null);
  const saas = variant === "saas";
  const v4Auth = saas && appearance === "v4";
  const safeNextPath = getSafeNextPath(nextPath);
  const callbackPath = authHrefWithNext("/auth/callback", safeNextPath);
  /*
   * Canonical origin, NOT window.location.origin (LIC-120). A user on the apex
   * domain would otherwise get auth links pointing at the apex, and
   * https://learnincurve.com/auth/callback returns "Not Found" - the apex→www
   * redirect only covers "/" and strips the path. See src/lib/site-url.ts.
   */
  const canonicalOrigin = getCanonicalOrigin();
  const accountSwitchPath = authHrefWithNext(
    mode === "sign-in" ? "/auth/sign-up" : "/auth/sign-in",
    safeNextPath,
  );

  useEffect(() => {
    const hint = readLastGoogleEmail();
    setGoogleHint(hint);
    // Prefer an explicit method write; fall back to Google cookie as a signal.
    setLastMethod(readLastAuthMethod() ?? (hint ? "google" : null));
    if (initialError) {
      showAuthToast(initialError, "error");
    }
  }, [initialError]);

  useEffect(() => {
    if (otpCooldownSeconds <= 0) return;
    const id = window.setTimeout(() => {
      setOtpCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [otpCooldownSeconds]);

  useEffect(() => {
    if (otpCooldownSeconds <= 0) return;
    // Keep the rate-limit banner in sync while it is the active message.
    setMessage((prev) => {
      if (!prev || !prev.startsWith("We've just sent you an email.")) return prev;
      return getEmailRateLimitMessage(otpCooldownSeconds);
    });
  }, [otpCooldownSeconds]);

  function startOtpCooldown(seconds: number, opts?: { announce?: boolean }) {
    const safe = Math.max(1, Math.floor(seconds));
    setOtpCooldownSeconds(safe);
    if (opts?.announce !== false) {
      setMessage(getEmailRateLimitMessage(safe));
      setIsError(false);
    }
  }

  /** Fire the same short LIC toast used by quiz Generate hints. */
  function showAuthToast(msg: string, kind: "warning" | "error") {
    showToast({
      message: msg,
      variant: kind,
      duration: 3500,
      position: "top-center",
    });
  }

  function requireTermsAcceptance(): boolean {
    if (mode !== "sign-up" || agreed) {
      return true;
    }

    const msg = TERMS_REQUIRED_COPY;
    setTermsError(true);
    setIsError(true);
    setMessage(msg);
    requestAnimationFrame(() => termsCheckboxRef.current?.focus());
    return false;
  }

  function handleAgreementChange(checked: boolean) {
    setAgreed(checked);
    if (checked && termsError) {
      setTermsError(false);
      setIsError(false);
      setMessage(null);
    }
  }

  function handleUseDifferentEmail() {
    const kept = awaitingConfirmEmail ?? email;
    setAwaitingConfirmEmail(null);
    setEmail(kept);
    setPassword("");
    setMessage(null);
    setIsError(false);
    requestAnimationFrame(() => emailInputRef.current?.focus());
  }

  function changeEmailAuthMode(next: EmailAuthMode) {
    setEmailAuthMode(next);
    setOtpSent(false);
    setOtpCode("");
    setMessage(null);
    setIsError(false);
    setSuggestGoogle(false);
  }

  function resetOtpEntry() {
    setOtpSent(false);
    setOtpCode("");
    setMessage(null);
    setIsError(false);
    requestAnimationFrame(() => emailInputRef.current?.focus());
  }

  function rejectInvalidEmail(method: "email" | "email_otp") {
    const friendly = getEmailAuthErrorMessage(
      { code: "email_address_invalid" },
      mode,
    );
    setIsError(true);
    setMessage(friendly.text);
    setSuggestGoogle(false);
    showAuthToast(friendly.text, "error");
    if (mode === "sign-up") {
      trackSignUpFailed({ method, reason: "invalid_email" });
    } else {
      trackSignInFailed({ method, reason: "invalid_email" });
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!requireTermsAcceptance()) return;
    if (otpCooldownSeconds > 0) return;
    if (!looksLikeEmail(email)) {
      rejectInvalidEmail("email_otp");
      return;
    }

    setLoading(true);
    setMessage(null);
    setIsError(false);

    if (mode === "sign-up") {
      writeAuthNextCookie(safeNextPath);
    }

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        // Sign-up may create; sign-in only for existing accounts (terms live on sign-up).
        shouldCreateUser: mode === "sign-up",
      },
    });

    if (error) {
      const reason = getAuthFailureReason(error);
      if (isEmailSendRateLimited(error)) {
        startOtpCooldown(parseEmailRateLimitSeconds(error.message));
        setOtpSent(true);
        setLoading(false);
        if (mode === "sign-up") {
          trackSignUpFailed({ method: "email_otp", reason: "rate_limited" });
        } else {
          trackSignInFailed({ method: "email_otp", reason: "rate_limited" });
        }
        return;
      }
      const friendly = getEmailAuthErrorMessage(error, mode);
      setIsError(true);
      setMessage(friendly.text);
      setSuggestGoogle(friendly.suggestGoogle);
      setLoading(false);
      showAuthToast(friendly.text, "error");
      if (mode === "sign-up") {
        trackSignUpFailed({ method: "email_otp", reason });
      } else {
        trackSignInFailed({ method: "email_otp", reason });
      }
      return;
    }

    setOtpSent(true);
    setOtpCode("");
    setLoading(false);
    setMessage("Check your email for a 6-digit code.");
    setIsError(false);
    startOtpCooldown(60, { announce: false });
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!looksLikeEmail(email)) {
      rejectInvalidEmail("email_otp");
      return;
    }
    const token = otpCode.trim();
    if (token.length < 6) {
      setIsError(true);
      setMessage("Enter the 6-digit code from your email.");
      return;
    }

    setLoading(true);
    setMessage(null);
    setIsError(false);

    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token,
      type: "email",
    });

    if (error || !data.session) {
      const friendly = getEmailAuthErrorMessage(
        error ?? { message: "Invalid or expired code." },
        mode,
      );
      setIsError(true);
      setMessage(friendly.text);
      setLoading(false);
      showAuthToast(friendly.text, "error");
      const reason = error ? getAuthFailureReason(error) : "otp_invalid";
      if (mode === "sign-up") {
        trackSignUpFailed({ method: "email_otp", reason });
      } else {
        trackSignInFailed({ method: "email_otp", reason });
      }
      return;
    }

    markHasAccount();
    writeLastAuthMethod("email");
    setLastMethod("email");

    await syncThemeCookieFromProfile().catch(() => {
      /* non-fatal */
    });

    if (mode === "sign-up") {
      trackSignedUp({ signup_method: "email_otp" });
    } else {
      trackSignedIn({ method: "email_otp" });
      clearAuthNextCookie();
    }

    const destination = await resolveConfirmedContinuePath(safeNextPath);
    router.push(destination);
    router.refresh();
  }

  async function handleResendOtp() {
    if (otpCooldownSeconds > 0) return;
    if (!looksLikeEmail(email)) {
      rejectInvalidEmail("email_otp");
      return;
    }
    setLoading(true);
    setMessage(null);
    setIsError(false);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: mode === "sign-up" },
    });
    setLoading(false);
    if (error) {
      if (isEmailSendRateLimited(error)) {
        startOtpCooldown(parseEmailRateLimitSeconds(error.message));
        if (mode === "sign-up") {
          trackSignUpFailed({ method: "email_otp", reason: "rate_limited" });
        } else {
          trackSignInFailed({ method: "email_otp", reason: "rate_limited" });
        }
        return;
      }
      const friendly = getEmailAuthErrorMessage(error, mode);
      setIsError(true);
      setMessage(friendly.text);
      showAuthToast(friendly.text, "error");
      return;
    }
    setMessage("Code resent. Check your email.");
    setIsError(false);
    startOtpCooldown(60, { announce: false });
  }

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();

    if (!requireTermsAcceptance()) {
      return;
    }

    if (!looksLikeEmail(email)) {
      rejectInvalidEmail("email");
      return;
    }

    setLoading(true);
    setMessage(null);
    setIsError(false);

    if (mode === "sign-up") {
      writeAuthNextCookie(safeNextPath);
    }

    const action =
      mode === "sign-up"
        ? supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${canonicalOrigin}${callbackPath}`,
            },
          })
        : supabase.auth.signInWithPassword({ email, password });

    const { data, error } = await action;

    if (error) {
      const friendly = getEmailAuthErrorMessage(error, mode);
      setIsError(true);
      setMessage(friendly.text);
      setSuggestGoogle(friendly.suggestGoogle);
      setLoading(false);
      showAuthToast(friendly.text, "error");
      const reason = getAuthFailureReason(error);
      if (mode === "sign-up") {
        trackSignUpFailed({ method: "email", reason });
      } else {
        trackSignInFailed({ method: "email", reason });
      }
      return;
    }

    // Repeat signup: Supabase returns success with no identities and sends no
    // email. Without this the user waits on "Check your inbox" forever.
    if (mode === "sign-up" && isRepeatSignup(data.user)) {
      const friendly = getEmailAuthErrorMessage(
        { code: "user_already_exists" },
        mode,
      );
      setIsError(true);
      setMessage(friendly.text);
      setSuggestGoogle(friendly.suggestGoogle);
      setLoading(false);
      showAuthToast(friendly.text, "error");
      trackSignUpFailed({ method: "email", reason: "already_registered" });
      return;
    }

    markHasAccount();
    writeLastAuthMethod("email");
    setLastMethod("email");

    // Sign-up with "Confirm email" on returns no session - user must click
    // the emailed link before /auth/callback signs them in. If confirmation
    // is off (or already-confirmed edge cases), signUp() returns a live
    // session immediately - treat that the same as a normal sign-in.
    if (mode === "sign-up" && !data.session) {
      trackSignedUp({ signup_method: "email" });
      setAwaitingConfirmEmail(email.trim());
      setLoading(false);
      return;
    }

    // Password sign-in never touches /auth/callback, so the theme mirror cookie
    // has to be seeded from the account here or a dark-mode user would land
    // light on any browser they haven't toggled in. See LIC-114.
    await syncThemeCookieFromProfile().catch(() => {
      /* non-fatal: worst case they land light and can toggle */
    });

    if (mode === "sign-up") {
      trackSignedUp({ signup_method: "email" });
    } else {
      trackSignedIn({ method: "email" });
      clearAuthNextCookie();
    }

    router.push(safeNextPath);
    router.refresh();
  }

  function handleForgetGoogleAccount() {
    forgetLastGoogleEmail();
    setGoogleHint(null);
    if (lastMethod === "google") {
      clearLastAuthMethod();
      setLastMethod(null);
    }
  }

  async function handleGoogle() {
    if (!requireTermsAcceptance()) {
      return;
    }

    setLoading(true);
    setMessage(null);
    setIsError(false);
    writeLastAuthMethod("google");
    setLastMethod("google");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${canonicalOrigin}${callbackPath}`,
        // Naming the account lets Google skip its chooser for people with more
        // than one Google session. It is only a hint: if that session has
        // expired, or the account can't be used, Google falls back to the
        // chooser on its own. Cleared via "Use a different Google account".
        ...(googleHint ? { queryParams: { login_hint: googleHint } } : {}),
      },
    });
    if (error) {
      setIsError(true);
      setMessage(error.message);
      setLoading(false);
      showAuthToast(error.message, "error");
      const reason = getAuthFailureReason(error);
      if (mode === "sign-up") {
        trackSignUpFailed({ method: "google", reason });
      } else {
        trackSignInFailed({ method: "google", reason });
      }
      return;
    }
    // Only claim an account once OAuth started successfully (redirect imminent).
    // Marking before signInWithOAuth permanently mis-labels abandoned flows.
    markHasAccount();
  }

  const linkClass = saas
    ? "font-medium text-orange hover:text-orange-dark"
    : "font-bold text-primary hover:text-primary-dark";

  const showLastUsed = mode === "sign-in";
  const lastUsedGoogle = showLastUsed && lastMethod === "google";
  const lastUsedEmail = showLastUsed && lastMethod === "email";

  if (awaitingConfirmEmail) {
    return (
      <div
        className={`${saas ? styles.root : ""} w-full ${saas ? "" : "max-w-md"} ${className}`.trim()}
      >
        <AuthCheckInbox
          email={awaitingConfirmEmail}
          variant={variant}
          nextPath={safeNextPath}
          onUseDifferentEmail={handleUseDifferentEmail}
        />
      </div>
    );
  }

  if (saas) {
    return (
      <div className={`${styles.root} w-full ${v4Auth ? "flex flex-col" : ""} ${className}`.trim()}>
        <div className={v4Auth ? "order-2 mt-6" : undefined}>
        {v4Auth ? (
          <p className="mb-3 mt-0 text-center text-[13px] text-ink/55">or</p>
        ) : null}
        <div className="relative mb-3">
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className={`${formActionSecondary} auth-saas-btn auth-saas-btn--secondary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <GoogleMark />
            Continue with Google
          </button>
          {lastUsedGoogle ? <LastUsedPill /> : null}
        </div>

        {googleHint && (
          <button
            type="button"
            onClick={handleForgetGoogleAccount}
            className="mb-3 w-full text-center text-[11px] text-ink/45 underline underline-offset-2 hover:text-ink/70"
          >
            Use a different Google account
          </button>
        )}

        {v4Auth ? null : (
          <div className="my-3 flex items-center gap-3" role="separator" aria-label="or email">
            <div className="h-px min-w-0 flex-1 bg-ink/[0.08]" aria-hidden />
            <span className="shrink-0 text-[11px] text-ink/45">or email</span>
            <div className="h-px min-w-0 flex-1 bg-ink/[0.08]" aria-hidden />
          </div>
        )}
        </div>

        <div className={v4Auth ? "order-1" : undefined}>
        <AuthEmailMethods
          mode={mode}
          appearance={appearance}
          emailAuthMode={emailAuthMode}
          onEmailAuthModeChange={changeEmailAuthMode}
          email={email}
          onEmailChange={setEmail}
          emailInputRef={emailInputRef}
          password={password}
          onPasswordChange={setPassword}
          otpCode={otpCode}
          onOtpCodeChange={setOtpCode}
          otpSent={otpSent}
          onResetOtp={resetOtpEntry}
          loading={loading}
          message={termsError ? null : message}
          isError={isError}
          suggestGoogle={suggestGoogle}
          onSuggestGoogle={() => void handleGoogle()}
          forgotPasswordHref={`/auth/forgot-password?next=${encodeURIComponent(safeNextPath)}`}
          onSendOtp={(ev) => void handleSendOtp(ev)}
          onVerifyOtp={(ev) => void handleVerifyOtp(ev)}
          onPasswordAuth={(ev) => void handleEmailAuth(ev)}
          onResendOtp={() => void handleResendOtp()}
          otpCooldownSeconds={otpCooldownSeconds}
          lastUsedEmail={lastUsedEmail}
          LastUsedPill={LastUsedPill}
        />
        </div>

        {mode === "sign-up" && (
          <div className={`mt-3.5 ${v4Auth ? "order-3" : ""}`}>
            <label className="flex items-start gap-2 text-[12.5px] leading-snug text-ink/55">
              <input
                ref={termsCheckboxRef}
                type="checkbox"
                checked={agreed}
                onChange={(e) => handleAgreementChange(e.target.checked)}
                required
                aria-invalid={termsError}
                aria-describedby={termsError ? "terms-error" : undefined}
                className={`mt-0.5 h-4 w-4 shrink-0 rounded border-ink/25 accent-orange transition-[box-shadow] duration-200 ${
                  termsError
                    ? "ring-2 ring-orange/55 ring-offset-2 ring-offset-cream"
                    : ""
                }`}
              />
              <span>
                I agree to the{" "}
                <Link href="/terms" className={linkClass} target="_blank">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className={linkClass} target="_blank">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            <AnimatePresence>
              {termsError && message ? (
                <TermsAgreementAlert key="terms-error" message={message} />
              ) : null}
            </AnimatePresence>
          </div>
        )}

        <p
          className={`mt-3.5 text-center text-[12.5px] text-ink/45 ${v4Auth ? "order-4" : ""}`}
        >
          {mode === "sign-in" ? (
            <>
              No account?{" "}
              <Link href={accountSwitchPath} className={linkClass}>
                Sign up
              </Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link href={accountSwitchPath} className={linkClass}>
                Sign in
              </Link>
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className={`w-full max-w-md ${className}`.trim()}>
      {mode === "sign-up" && (
        <div className="mb-5">
          <label className="flex items-start gap-2 text-sm text-ink-soft">
            <input
              ref={termsCheckboxRef}
              type="checkbox"
              checked={agreed}
              onChange={(e) => handleAgreementChange(e.target.checked)}
              required
              aria-invalid={termsError}
              aria-describedby={termsError ? "terms-error" : undefined}
              className={`mt-0.5 h-4 w-4 shrink-0 accent-orange transition-[box-shadow] duration-200 ${
                termsError
                  ? "ring-2 ring-orange/55 ring-offset-2 ring-offset-cream"
                  : ""
              }`}
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className={linkClass} target="_blank">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className={linkClass} target="_blank">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          <AnimatePresence>
            {termsError && message ? (
              <TermsAgreementAlert key="terms-error" message={message} />
            ) : null}
          </AnimatePresence>
        </div>
      )}

      <div className={`relative ${googleHint ? "mb-2" : "mb-6"}`}>
        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="btn btn-secondary flex w-full items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <GoogleMark />
          Continue with Google
        </button>
        {lastUsedGoogle ? <LastUsedPill /> : null}
      </div>

      {googleHint && (
        <button
          type="button"
          onClick={handleForgetGoogleAccount}
          className="mb-6 w-full text-center font-body text-xs text-ink-soft underline underline-offset-2 hover:text-ink"
        >
          Use a different Google account
        </button>
      )}

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-dashed border-line" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-surface px-3 font-body text-xs font-bold uppercase tracking-wider text-ink-soft">
            or email
          </span>
        </div>
      </div>

      <form onSubmit={handleEmailAuth} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-2 block font-body text-xs font-bold uppercase tracking-wider text-ink-soft"
          >
            Email
          </label>
          <input
            ref={emailInputRef}
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
            autoComplete="email"
          />
        </div>
        <div>
          <label
            htmlFor="password"
            className="mb-2 block font-body text-xs font-bold uppercase tracking-wider text-ink-soft"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-field"
            autoComplete={
              mode === "sign-up" ? "new-password" : "current-password"
            }
          />
          {mode === "sign-in" && (
            <Link
              href={`/auth/forgot-password?next=${encodeURIComponent(safeNextPath)}`}
              className="mt-2 inline-block text-sm font-bold text-primary hover:text-primary-dark"
            >
              Forgot password?
            </Link>
          )}
        </div>

        {message && !termsError && (
          <p
            className={`font-body text-[12.5px] font-semibold ${isError ? "text-rust" : "text-olive"}`}
            role="alert"
          >
            {message}
          </p>
        )}
        {suggestGoogle && isError ? (
          <button
            type="button"
            onClick={() => void handleGoogle()}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-ink/15 bg-paper px-4 text-[13px] font-semibold text-ink active:scale-[0.98]"
          >
            Use Google instead
          </button>
        ) : null}

        <div className="relative">
          <button
            type="submit"
            disabled={loading}
            aria-busy={loading}
            aria-label={
              loading
                ? "Working"
                : mode === "sign-up"
                  ? "Create account"
                  : "Sign in"
            }
            className="btn flex w-full items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Spinner
                variant="bars"
                size={16}
                className="text-current"
                aria-hidden
              />
            ) : mode === "sign-up" ? (
              "Create account"
            ) : (
              "Sign in"
            )}
          </button>
          {lastUsedEmail && !loading ? (
            <LastUsedPill tone="on-action" />
          ) : null}
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-ink-soft">
        {mode === "sign-in" ? (
          <>
            No account?{" "}
            <Link href={accountSwitchPath} className={linkClass}>
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href={accountSwitchPath} className={linkClass}>
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
