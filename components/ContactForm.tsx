"use client";

import { useRef, useState, type FormEvent } from "react";
import { profile } from "@/lib/content";

const FORM_ENDPOINT = "https://formsubmit.co/ajax/aakifhabib8844@gmail.com";

type FieldName = "name" | "email" | "message";
type Errors = Partial<Record<FieldName, string>>;
type Status = { state: "idle" } | { state: "success" } | { state: "error" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(values: Record<FieldName, string>): Errors {
  const errors: Errors = {};
  if (values.name.trim().length < 2) errors.name = "Please tell me your name.";
  if (!EMAIL_RE.test(values.email.trim())) errors.email = "Please enter a valid email address.";
  if (values.message.trim().length < 10) errors.message = "A little more detail helps — at least 10 characters.";
  return errors;
}

export default function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [sending, setSending] = useState(false);
  const [fallback, setFallback] = useState<{ mailto: string; whatsapp: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    // Honeypot: real visitors never fill this hidden field.
    if (String(data.get("_honey") ?? "").trim() !== "") {
      return;
    }

    const values = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
    };

    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setStatus({ state: "idle" });
      // Move focus to the first field that needs attention so keyboard and
      // screen-reader visitors are not left wondering why nothing happened.
      const firstBad = (["name", "email", "message"] as FieldName[]).find((k) => nextErrors[k]);
      if (firstBad) {
        const el = form.querySelector<HTMLElement>(`[name="${firstBad}"]`);
        el?.focus();
      }
      return;
    }

    setSending(true);
    setStatus({ state: "idle" });

    try {
      const response = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          message: values.message.trim(),
          _subject: `New portfolio enquiry — ${values.name.trim()}`,
          _template: "table",
          _captcha: "false",
          _honey: "",
        }),
      });

      let payload: { success?: boolean | string; message?: string } | null = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      // FormSubmit answers HTTP 200 even for errors and sends `success` as a
      // string, so only an explicit "true" counts as delivered.
      const ok = response.ok && payload !== null && String(payload.success) === "true";
      if (!ok) {
        throw new Error(payload?.message || `Request failed (${response.status})`);
      }

      setStatus({ state: "success" });
      form.reset();
      setErrors({});
      setFallback(null);
    } catch {
      // Don't lose what they wrote: offer prefilled email / WhatsApp hand-offs.
      const subject = encodeURIComponent(`Portfolio enquiry — ${values.name.trim()}`);
      const body = encodeURIComponent(
        `${values.message.trim()}\n\n— ${values.name.trim()}\n${values.email.trim()}`,
      );
      setFallback({
        mailto: `mailto:${profile.email}?subject=${subject}&body=${body}`,
        whatsapp: `${profile.whatsapp}?text=${encodeURIComponent(
          `Hi Muhammad — ${values.name.trim()} here (${values.email.trim()}).\n\n${values.message.trim()}`,
        )}`,
      });
      setStatus({ state: "error" });
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      ref={formRef}
      className="contact-form"
      onSubmit={handleSubmit}
      noValidate
      aria-label="Contact form"
      aria-busy={sending}
    >
      <div className="form-head">
        <h3>Send a message</h3>
        <span>Goes straight to my inbox</span>
      </div>

      <input
        type="text"
        name="_honey"
        tabIndex={-1}
        autoComplete="off"
        className="honeypot"
        aria-hidden="true"
      />

      <div className="field-row">
        <div className={`field${errors.name ? " has-error" : ""}`}>
          <label htmlFor="contact-name">
            Your name <i aria-hidden="true">*</i>
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            placeholder="Ayesha Khan"
            autoComplete="name"
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "contact-name-error" : undefined}
            onInput={() => errors.name && setErrors((e) => ({ ...e, name: undefined }))}
          />
          {errors.name ? (
            <span className="field-error" id="contact-name-error">
              {errors.name}
            </span>
          ) : null}
        </div>

        <div className={`field${errors.email ? " has-error" : ""}`}>
          <label htmlFor="contact-email">
            Email address <i aria-hidden="true">*</i>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            inputMode="email"
            required
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "contact-email-error" : undefined}
            onInput={() => errors.email && setErrors((e) => ({ ...e, email: undefined }))}
          />
          {errors.email ? (
            <span className="field-error" id="contact-email-error">
              {errors.email}
            </span>
          ) : null}
        </div>
      </div>

      <div className={`field${errors.message ? " has-error" : ""}`}>
        <label htmlFor="contact-message">
          Tell me about your project <i aria-hidden="true">*</i>
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          placeholder="What are you building, and what would success look like?"
          required
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "contact-message-error" : undefined}
          onInput={() => errors.message && setErrors((e) => ({ ...e, message: undefined }))}
        />
        {errors.message ? (
          <span className="field-error" id="contact-message-error">
            {errors.message}
          </span>
        ) : null}
      </div>

      <button type="submit" className="btn btn--ember form-submit" disabled={sending}>
        {sending ? "Sending…" : "Send message"}
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 17 17 7" />
          <path d="M8 7h9v9" />
        </svg>
      </button>

      {status.state === "success" ? (
        <div className="form-status success" role="status">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7" />
          </svg>
          <span>
            Thanks — your message is on its way. I usually reply within one working day.
          </span>
        </div>
      ) : null}

      {status.state === "error" ? (
        <div className="form-status error" role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16.5v.01" />
          </svg>
          <div>
            <span>
              The form couldn&apos;t send just now — your message is still in the fields above. Send it straight
              from your own inbox or WhatsApp instead:
            </span>
            <div className="form-fallbacks">
              <a href={fallback?.mailto ?? `mailto:${profile.email}`} className="fallback-link">
                Email it to me
              </a>
              <a
                href={fallback?.whatsapp ?? profile.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="fallback-link"
              >
                Send on WhatsApp
              </a>
            </div>
          </div>
        </div>
      ) : null}

      <div className="form-foot">
        <span>No spam, ever. Your details are only used to reply.</span>
        <span>Or email {profile.email}</span>
      </div>
    </form>
  );
}
