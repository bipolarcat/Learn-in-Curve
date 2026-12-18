"use client";

import { useState } from "react";
import { SoftNavBackLink } from "@/components/SoftNavBackLink";
import { Spinner } from "@/components/ui/spinner";
import {
  fieldErrorHint,
  formActionPrimary,
  quietFormSurface,
} from "@/components/ui/semantic";
import { SOFT_NAV_BACK } from "@/lib/soft-nav-back";
import styles from "./ContactPage.module.css";

type ContactFormProps = {
  description: string;
  phone: string;
  email: string;
  web: { label: string; url: string };
  /** Public-site skin. The same submit handler posts to /api/contact. */
  appearance?: "v4";
};

type Status = "idle" | "submitting" | "success" | "error";

const fieldClass = styles.field;
const labelClass = styles.label;

/**
 * Get in touch - paper scroll + quiet form surface.
 * Desktop: left copy column (title top / details bottom) aligned to the
 * form card on the right.
 */
export function ContactForm({
  description,
  phone,
  email,
  web,
  appearance,
}: ContactFormProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const back = SOFT_NAV_BACK.home;
  const submitting = status === "submitting";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!formEmail.trim() || !message.trim()) {
      setStatus("error");
      setErrorMsg("Email and message are required.");
      return;
    }

    setStatus("submitting");
    setErrorMsg(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email: formEmail,
          subject,
          message,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setStatus("error");
        setErrorMsg(
          typeof data.error === "string"
            ? data.error
            : "Couldn't send - please try again.",
        );
        return;
      }

      setStatus("success");
    } catch {
      setStatus("error");
      setErrorMsg("Couldn't send - check your connection and try again.");
    }
  }

  const details = (
    <aside className={styles.details} aria-label="Contact details">
      <p className={styles.detailBlock}>
        <span className={styles.detailLabel}>Email</span>
        <a href={`mailto:${email}`} className={styles.detailLink}>
          {email}
        </a>
      </p>
      <p className={styles.detailBlock}>
        <span className={styles.detailLabel}>Phone</span>
        <a
          href={`tel:${phone.replace(/\s+/g, "")}`}
          className={styles.detailLink}
        >
          {phone}
        </a>
      </p>
      <p className={styles.detailBlock}>
        <span className={styles.detailLabel}>Web</span>
        <a
          href={web.url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.detailLink}
        >
          {web.label}
        </a>
      </p>
    </aside>
  );

  if (appearance === "v4") {
    const v4Field =
      "w-full rounded-[12px] border-[1.5px] border-[color:var(--v4-sage-line)] bg-white px-3.5 py-3.5 font-v4-body text-[16px] font-normal text-[color:var(--v4-ink)]";
    return (
      <div className="flex flex-col gap-6">
        <p className="m-0 text-[18px] leading-[1.6] text-[color:var(--v4-ink)]">
          {description}
        </p>
        <div className="flex flex-wrap gap-3">
          <div className="min-w-[min(100%,200px)] flex-1 basis-[200px] rounded-[18px] bg-[color:var(--v4-peach)] p-[18px] text-[color:var(--v4-ink)]">
            <div className="text-[13px] font-bold">Email</div>
            <a href={`mailto:${email}`} className="font-semibold text-[color:var(--v4-ink)]">
              {email}
            </a>
          </div>
          <div className="min-w-[min(100%,200px)] flex-1 basis-[200px] rounded-[18px] border border-[color:var(--v4-sage-line)] bg-[color:var(--v4-sage)] p-[18px]">
            <div className="text-[13px] font-bold">Phone</div>
            <a
              href={`tel:${phone.replace(/\s+/g, "")}`}
              className="font-semibold text-[color:var(--v4-ink)]"
            >
              {phone}
            </a>
          </div>
          <div className="min-w-[min(100%,200px)] flex-1 basis-[200px] rounded-[18px] bg-[color:var(--v4-green)] p-[18px] text-[color:var(--v4-ground)]">
            <div className="text-[13px] font-bold text-[color:var(--v4-peach)]">Web</div>
            <a
              href={web.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[color:var(--v4-ground)]"
            >
              {web.label}
            </a>
          </div>
        </div>
        <div className="rounded-3xl border-[1.5px] border-[color:var(--v4-ink)] bg-white p-7">
          {status === "success" ? (
            <p className="m-0 text-[16px] font-semibold" role="status">
              Thanks - message received. We&apos;ll get back to you soon.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-wrap gap-4" noValidate>
              <label className="flex min-w-[min(100%,220px)] flex-1 basis-[220px] flex-col gap-2 text-[14px] font-semibold">
                First name
                <input
                  id="firstname"
                  type="text"
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={v4Field}
                />
              </label>
              <label className="flex min-w-[min(100%,220px)] flex-1 basis-[220px] flex-col gap-2 text-[14px] font-semibold">
                Last name
                <input
                  id="lastname"
                  type="text"
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={v4Field}
                />
              </label>
              <label className="flex min-w-[min(100%,220px)] flex-1 basis-[220px] flex-col gap-2 text-[14px] font-semibold">
                Email
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className={v4Field}
                />
              </label>
              <label className="flex min-w-[min(100%,220px)] flex-1 basis-[220px] flex-col gap-2 text-[14px] font-semibold">
                Subject
                <input
                  id="subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className={v4Field}
                />
              </label>
              <label className="flex min-w-full flex-1 basis-full flex-col gap-2 text-[14px] font-semibold">
                Message
                <textarea
                  id="message"
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className={`${v4Field} resize-y`}
                />
              </label>
              {errorMsg ? (
                <p className={`${fieldErrorHint} basis-full`} role="alert">
                  {errorMsg}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={submitting}
                aria-busy={submitting}
                aria-label={submitting ? "Sending message" : "Send message"}
                className="v4-site-tap inline-flex min-h-11 items-center rounded-xl bg-[color:var(--v4-action)] px-6 py-3.5 text-[16px] font-semibold text-white disabled:opacity-80"
              >
                {submitting ? (
                  <Spinner
                    variant="ellipsis"
                    size={14}
                    className="text-current"
                    aria-hidden
                  />
                ) : (
                  "Send message"
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className={styles.page}>
      <div className={`wrap ${styles.inner}`}>
        <SoftNavBackLink
          href={back.href}
          label={back.label}
          busyLabel={back.busyLabel}
          className={styles.back}
        />

        <div className={styles.layout}>
          <div className={styles.copy}>
            <header className={styles.header}>
              <h1 className={styles.title}>
                Get in <span className="text-orange">touch</span>
              </h1>
              <p className={styles.lead}>{description}</p>
            </header>
            <div className={styles.detailsDesktop}>{details}</div>
          </div>

          <div className={`${quietFormSurface} ${styles.card}`}>
            {status === "success" ? (
              <p className={styles.success} role="status">
                Thanks - message received. We&apos;ll get back to you soon.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className={styles.form} noValidate>
                <div className={styles.row}>
                  <div className={styles.fieldWrap}>
                    <label htmlFor="firstname" className={labelClass}>
                      First name
                    </label>
                    <input
                      id="firstname"
                      type="text"
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className={fieldClass}
                      placeholder="First name"
                    />
                  </div>
                  <div className={styles.fieldWrap}>
                    <label htmlFor="lastname" className={labelClass}>
                      Last name
                    </label>
                    <input
                      id="lastname"
                      type="text"
                      autoComplete="family-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className={fieldClass}
                      placeholder="Last name"
                    />
                  </div>
                </div>

                <div className={styles.fieldWrap}>
                  <label htmlFor="email" className={labelClass}>
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className={fieldClass}
                    placeholder="you@email.com"
                  />
                </div>

                <div className={styles.fieldWrap}>
                  <label htmlFor="subject" className={labelClass}>
                    Subject
                  </label>
                  <input
                    id="subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className={fieldClass}
                    placeholder="What’s this about?"
                  />
                </div>

                <div className={styles.fieldWrap}>
                  <label htmlFor="message" className={labelClass}>
                    Message
                  </label>
                  <textarea
                    id="message"
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className={`${fieldClass} ${styles.textarea}`}
                    placeholder="Type your message here."
                  />
                </div>

                {errorMsg ? (
                  <p className={fieldErrorHint} role="alert">
                    {errorMsg}
                  </p>
                ) : null}

                <div className={styles.submitRow}>
                  <button
                    type="submit"
                    disabled={submitting}
                    aria-busy={submitting}
                    aria-label={
                      submitting ? "Sending message" : "Send message"
                    }
                    className={`${formActionPrimary} ${styles.submit} disabled:opacity-80`}
                  >
                    {submitting ? (
                      <Spinner
                        variant="ellipsis"
                        size={14}
                        className="text-current"
                        aria-hidden
                      />
                    ) : (
                      "Send message"
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className={styles.detailsMobile}>{details}</div>
        </div>
      </div>
    </section>
  );
}
