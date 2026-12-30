"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { config } from "@/lib/config";
import { Icon } from "@/components/icons";
import { Logo, inputClass, primaryBtn } from "@/components/ui";

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token.trim()) {
      setError("Paste the reset token from your email (or demo token) first.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The two passwords do not match. Type them again carefully.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.resetPassword(token.trim(), newPassword);
      setDone(true);
      window.setTimeout(() => router.replace("/login"), 1600);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not reset your password. The link may have expired — request a new one.",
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
        Set a new password
      </h1>
      <p className="mt-3 text-center text-sm leading-relaxed text-muted">
        Choose a password you will remember — at least 6 characters.
      </p>

      {done ? (
        <div
          className="pop-in mt-7 rounded-2xl border border-teal/45 bg-teal/10 p-5 text-center"
          role="status"
        >
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-teal to-teal-dark text-[#03211c]">
            <Icon name="check" size={28} className="[stroke-width:3]" />
          </span>
          <p className="mt-3 text-[16.5px] font-extrabold">Password updated!</p>
          <p className="mt-1 text-sm text-muted">Taking you to log in with your new password…</p>
          <Link href="/login" className={`${primaryBtn} mt-4`}>
            Log in now <Icon name="arrowRight" size={16} />
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-7 space-y-3.5">
          <div>
            <label htmlFor="reset-token" className="mb-1.5 block text-sm font-bold">
              Reset token
            </label>
            <input
              id="reset-token"
              autoComplete="one-time-code"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste the token from your reset link"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="new-password" className="mb-1.5 block text-sm font-bold">
              New password
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className={`${inputClass} pr-20`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-[13px] font-extrabold text-teal"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-bold">
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Type it once more"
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
            {busy ? "Updating…" : "Reset password"} <Icon name="arrowRight" size={18} />
          </button>
          <p className="text-center text-sm text-muted">
            Link expired?{" "}
            <Link href="/forgot-password" className="font-extrabold text-teal">
              Request a new one
            </Link>
          </p>
        </form>
      )}
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={<main className="grid min-h-dvh place-items-center text-muted">Loading…</main>}
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
