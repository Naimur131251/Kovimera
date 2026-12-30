"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { config } from "@/lib/config";
import { Icon } from "./icons";
import { Logo } from "./ui";

function AuthFormInner({ mode }: { mode: "login" | "register" }) {
  const { user, ready, login, register, demo } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [busy, setBusy] = useState<"" | "form" | "demo">("");

  useEffect(() => {
    if (ready && user) router.replace("/home");
  }, [ready, user, router]);

  useEffect(() => {
    if (mode === "login" && searchParams.get("demo") === "1" && ready && !user) {
      void runDemo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  async function runDemo() {
    if (busy) return;
    setBusy("demo");
    setError("");
    try {
      await demo();
      router.replace("/home");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Demo login failed. Please try again.");
      setBusy("");
    }
  }

  function validate(): string {
    if (mode === "register") {
      if (name.trim().length < 2) return "Please enter your full name.";
      if (!/^[a-z0-9_]{3,24}$/.test(username.trim().toLowerCase()))
        return "Username must be 3–24 characters: lowercase letters, numbers or underscores.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Please enter a valid email address.";
    if (password.length < 6) return "Password must be at least 6 characters.";
    return "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = validate();
    setFieldError(problem);
    if (problem) return;
    setBusy("form");
    setError("");
    try {
      if (mode === "register") {
        await register(name.trim(), username.trim().toLowerCase(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      router.replace("/home");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy("");
    }
  }

  const inputClass =
    "min-h-12 w-full rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink placeholder:text-faint";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="mx-auto" aria-label={`${config.name} home`}>
        <Logo size={56} />
      </Link>
      <h1 className="mt-5 text-center text-[28px] font-extrabold tracking-tight">
        {mode === "register" ? `Join ${config.name}` : `Welcome back`}
      </h1>
      <p className="mt-2 text-center text-sm font-semibold tracking-[0.22em] text-teal">{config.tagline}</p>
      <p className="mt-3 text-center text-sm leading-relaxed text-muted">
        {mode === "register"
          ? "Create your account and start proving concepts today."
          : "Log in to continue your path and keep your streak alive."}
      </p>

      <button
        onClick={runDemo}
        disabled={busy !== ""}
        className="mt-7 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#fcd34d] to-gold-dark px-5 py-3.5 font-extrabold text-[#2b1a00] shadow-[0_14px_30px_rgba(251,191,36,0.28)] transition active:scale-[0.98] disabled:opacity-60"
      >
        <Icon name="play" size={18} filled />
        {busy === "demo" ? "Opening demo…" : "Try the demo account — one click"}
      </button>

      <div className="my-6 flex items-center gap-3 text-xs font-extrabold tracking-widest text-faint">
        <span className="h-px flex-1 bg-line-2" /> OR <span className="h-px flex-1 bg-line-2" />
      </div>

      <form onSubmit={submit} noValidate className="space-y-3.5">
        {mode === "register" && (
          <>
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-bold">
                Full name
              </label>
              <input
                id="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="username" className="mb-1.5 block text-sm font-bold">
                Username
              </label>
              <input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your_username"
                className={inputClass}
              />
              <p className="mt-1.5 text-xs text-faint">This becomes your public portfolio link.</p>
            </div>
          </>
        )}
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-bold">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-bold">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

        {mode === "login" && (
          <p className="text-right">
            <Link
              href="/forgot-password"
              className="inline-flex min-h-10 items-center text-[13.5px] font-extrabold text-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
            >
              Forgot password?
            </Link>
          </p>
        )}

        {(fieldError || error) && (
          <p className="rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
            {fieldError || error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy !== ""}
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3.5 font-extrabold text-[#03211c] transition active:scale-[0.98] disabled:opacity-60"
        >
          {busy === "form"
            ? mode === "register"
              ? "Creating account…"
              : "Logging in…"
            : mode === "register"
              ? "Create account"
              : "Log in"}
          <Icon name="arrowRight" size={18} />
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {mode === "register" ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-extrabold text-teal">
              Log in
            </Link>
          </>
        ) : (
          <>
            New to {config.name}?{" "}
            <Link href="/register" className="font-extrabold text-teal">
              Create an account
            </Link>
          </>
        )}
      </p>
    </main>
  );
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  return (
    <Suspense fallback={<main className="grid min-h-dvh place-items-center text-muted">Loading…</main>}>
      <AuthFormInner mode={mode} />
    </Suspense>
  );
}
