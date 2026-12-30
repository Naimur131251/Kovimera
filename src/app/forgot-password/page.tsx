"use client";

import { useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { config } from "@/lib/config";
import { Icon } from "@/components/icons";
import { Logo, inputClass, primaryBtn } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [demoResetToken, setDemoResetToken] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.forgotPassword(email.trim());
      setDemoResetToken(result.demoResetToken || "");
      setSent(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not start password reset. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="mx-auto" aria-label={`${config.name} home`}>
        <Logo size={56} />
      </Link>
      <h1 className="mt-5 text-center text-[28px] font-extrabold tracking-tight">
        Forgot your password?
      </h1>
      <p className="mt-3 text-center text-sm leading-relaxed text-muted">
        Enter the email you signed up with and we will help you set a new password.
      </p>

      {sent ? (
        <div className="mt-7 rounded-2xl border border-teal/45 bg-teal/10 p-5" role="status">
          <p className="flex items-center gap-2 text-[15px] font-extrabold text-teal">
            <Icon name="check" size={18} /> Check your inbox
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            If an account exists for <b className="text-ink">{email.trim()}</b>, a password reset
            link is on its way. The link expires soon, so use it right away.
          </p>
          {demoResetToken && (
            <div className="mt-4 rounded-xl border border-gold/45 bg-gold/10 p-4">
              <p className="text-[13px] font-extrabold text-gold">Demo mode — no email is sent</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                This server returned a demo reset token instead of emailing a link, so you can
                still finish the reset here:
              </p>
              <p className="mt-2 break-all rounded-lg bg-navy/70 px-3 py-2 font-mono text-[13px] font-bold text-ink">
                {demoResetToken}
              </p>
              <Link
                href={`/reset-password?token=${encodeURIComponent(demoResetToken)}`}
                className={`${primaryBtn} mt-3 w-full`}
              >
                Reset my password <Icon name="arrowRight" size={16} />
              </Link>
            </div>
          )}
          <Link
            href="/login"
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-extrabold text-teal"
          >
            <Icon name="back" size={16} /> Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-7 space-y-3.5">
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-bold">
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>
          {error && (
            <p
              className="rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose"
              role="alert"
            >
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className={`${primaryBtn} min-h-13 w-full`}>
            {busy ? "Sending…" : "Send reset link"} <Icon name="arrowRight" size={18} />
          </button>
          <p className="text-center text-sm text-muted">
            Remembered it?{" "}
            <Link href="/login" className="font-extrabold text-teal">
              Log in
            </Link>
          </p>
        </form>
      )}
    </main>
  );
}
