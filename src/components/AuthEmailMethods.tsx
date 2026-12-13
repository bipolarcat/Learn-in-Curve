"use client";

import Link from "next/link";
import type { FormEvent, ReactNode, RefObject } from "react";
import { formActionPrimary } from "@/components/ui/semantic";
import { Spinner } from "@/components/ui/spinner";
import styles from "@/components/AuthForm.module.css";

export type EmailAuthMode = "otp" | "password";

type AuthEmailMethodsProps = {
  mode: "sign-in" | "sign-up";
  emailAuthMode: EmailAuthMode;
  onEmailAuthModeChange: (next: EmailAuthMode) => void;
  email: string;
  onEmailChange: (value: string) => void;
  emailInputRef: RefObject<HTMLInputElement | null>;
  password: string;
  onPasswordChange: (value: string) => void;
  otpCode: string;
  onOtpCodeChange: (value: string) => void;
  otpSent: boolean;
  onResetOtp: () => void;
  loading: boolean;
  message: string | null;
  isError: boolean;
  suggestGoogle: boolean;
  onSuggestGoogle: () => void;
  forgotPasswordHref: string;
  onSendOtp: (e: FormEvent) => void;
  onVerifyOtp: (e: FormEvent) => void;
  onPasswordAuth: (e: FormEvent) => void;
  onResendOtp: () => void;
  /** Seconds left before Resend is allowed (LIC-234). 0 = ready. */
  otpCooldownSeconds?: number;
  lastUsedEmail: boolean;
  LastUsedPill: (props: { tone?: "ink" | "on-action" }) => ReactNode;
};

/**
 * Email auth block: OTP-first, password as secondary.
 * Shared by the saas AuthForm (desk + auth pages).
 */
export function AuthEmailMethods({
  mode,
  emailAuthMode,
  onEmailAuthModeChange,
  email,
  onEmailChange,
  emailInputRef,
  password,
  onPasswordChange,
  otpCode,
  onOtpCodeChange,
  otpSent,
  onResetOtp,
  loading,
  message,
  isError,
  suggestGoogle,
  onSuggestGoogle,
  forgotPasswordHref,
  onSendOtp,
  onVerifyOtp,
  onPasswordAuth,
  onResendOtp,
  otpCooldownSeconds = 0,
  lastUsedEmail,
  LastUsedPill,
}: AuthEmailMethodsProps) {
  const inputClass = `${styles.input} auth-saas-input`;
  const resendCoolingDown = otpCooldownSeconds > 0;

  if (emailAuthMode === "password") {
    return (
      <div className="space-y-2.5">
        <form onSubmit={onPasswordAuth} className="space-y-2.5">
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-[12px] font-medium text-ink/65"
            >
              Email
            </label>
            <input
              ref={emailInputRef}
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              className={inputClass}
              autoComplete="email"
              placeholder="you@email.com"
            />
          </div>
          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-[12px] font-medium text-ink/65"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              className={inputClass}
              autoComplete={
                mode === "sign-up" ? "new-password" : "current-password"
              }
              placeholder={
                mode === "sign-up" ? "At least 6 characters" : "••••••••"
              }
            />
            {mode === "sign-in" ? (
              <Link
                href={forgotPasswordHref}
                className="mt-1.5 inline-block text-[12px] font-medium text-orange hover:text-orange-dark"
              >
                Forgot password?
              </Link>
            ) : null}
          </div>

          {message && (
            <p
              className={`text-[12.5px] font-semibold ${isError ? "text-rust" : "text-olive"}`}
              role="alert"
            >
              {message}
            </p>
          )}
          {suggestGoogle && isError ? (
            <button
              type="button"
              onClick={onSuggestGoogle}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-ink/15 bg-paper px-4 text-[13px] font-semibold text-ink active:scale-[0.98]"
            >
              Use Google instead
            </button>
          ) : null}

          <div className="relative mt-0.5">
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
              className={`${formActionPrimary} auth-saas-btn auth-saas-btn--primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50`}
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

        <button
          type="button"
          onClick={() => onEmailAuthModeChange("otp")}
          className="w-full text-center text-[12px] font-medium text-ink/55 underline decoration-ink/20 underline-offset-2 hover:text-ink/75"
        >
          Email me a code instead
        </button>
      </div>
    );
  }

  if (otpSent) {
    return (
      <div className="space-y-2.5">
        <p className="m-0 text-[13px] leading-snug text-ink/70">
          We sent a 6-digit code to{" "}
          <span className="font-semibold text-ink">{email.trim()}</span>.
        </p>
        <form onSubmit={onVerifyOtp} className="space-y-2.5">
          <div>
            <label
              htmlFor="otp-code"
              className="mb-1 block text-[12px] font-medium text-ink/65"
            >
              Code
            </label>
            <input
              id="otp-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={8}
              required
              value={otpCode}
              onChange={(e) =>
                onOtpCodeChange(e.target.value.replace(/\s+/g, ""))
              }
              className={`${inputClass} tracking-[0.2em]`}
              placeholder="123456"
              autoFocus
            />
          </div>

          {message && (
            <p
              className={`text-[12.5px] font-semibold ${isError ? "text-rust" : "text-olive"}`}
              role="alert"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || otpCode.trim().length < 6}
            aria-busy={loading}
            aria-label={loading ? "Verifying" : "Verify code"}
            className={`${formActionPrimary} auth-saas-btn auth-saas-btn--primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {loading ? (
              <Spinner
                variant="bars"
                size={16}
                className="text-current"
                aria-hidden
              />
            ) : (
              "Verify code"
            )}
          </button>
        </form>

        <div className="flex flex-col gap-1.5 text-center text-[12px]">
          <button
            type="button"
            onClick={onResendOtp}
            disabled={loading || resendCoolingDown}
            className="font-medium text-orange hover:text-orange-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {resendCoolingDown
              ? `Send a new code in ${otpCooldownSeconds}s`
              : "Send a new code"}
          </button>
          <button
            type="button"
            onClick={() => onEmailAuthModeChange("password")}
            className="font-medium text-ink/55 underline decoration-ink/20 underline-offset-2 hover:text-ink/75"
          >
            Use password instead
          </button>
          <button
            type="button"
            onClick={onResetOtp}
            className="font-medium text-ink/45 underline decoration-ink/15 underline-offset-2 hover:text-ink/65"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <form onSubmit={onSendOtp} className="space-y-2.5">
        <div>
          <label
            htmlFor="email"
            className="mb-1 block text-[12px] font-medium text-ink/65"
          >
            Email
          </label>
          <input
            ref={emailInputRef}
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            className={inputClass}
            autoComplete="email"
            placeholder="you@email.com"
          />
        </div>

        {message && (
          <p
            className={`text-[12.5px] font-semibold ${isError ? "text-rust" : "text-olive"}`}
            role="alert"
          >
            {message}
          </p>
        )}
        {suggestGoogle && isError ? (
          <button
            type="button"
            onClick={onSuggestGoogle}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-ink/15 bg-paper px-4 text-[13px] font-semibold text-ink active:scale-[0.98]"
          >
            Use Google instead
          </button>
        ) : null}

        <div className="relative mt-0.5">
          <button
            type="submit"
            disabled={loading || resendCoolingDown}
            aria-busy={loading}
            aria-label={
              loading
                ? "Sending code"
                : resendCoolingDown
                  ? `Send a new code in ${otpCooldownSeconds}s`
                  : "Email me a code"
            }
            className={`${formActionPrimary} auth-saas-btn auth-saas-btn--primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {loading ? (
              <Spinner
                variant="bars"
                size={16}
                className="text-current"
                aria-hidden
              />
            ) : resendCoolingDown ? (
              `Send a new code in ${otpCooldownSeconds}s`
            ) : (
              "Email me a code"
            )}
          </button>
          {lastUsedEmail && !loading ? (
            <LastUsedPill tone="on-action" />
          ) : null}
        </div>
      </form>

      <button
        type="button"
        onClick={() => onEmailAuthModeChange("password")}
        className="w-full text-center text-[12px] font-medium text-ink/55 underline decoration-ink/20 underline-offset-2 hover:text-ink/75"
      >
        Use password instead
      </button>
    </div>
  );
}
