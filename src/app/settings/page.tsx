"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Icon } from "@/components/icons";
import { AppShell } from "@/components/shell";
import { Avatar } from "@/components/ui";
import type { User } from "@/lib/types";
import { pushState, subscribePush, unsubscribePush, type PushState } from "@/lib/pwa";

export default function SettingsPage() {
  const { user } = useAuth();
  if (!user) {
    return (
      <AppShell>
        <div className="fade-up">
          <h1 className="text-[25px] font-extrabold tracking-tight">Settings</h1>
          <p className="mt-2 text-sm text-muted">Loading your profile…</p>
        </div>
      </AppShell>
    );
  }
  // Keyed by user id so the form initializes from the loaded profile.
  return <SettingsForm key={user.id} user={user} />;
}

function SettingsForm({ user }: { user: User }) {
  const { setUser, logout } = useAuth();
  const router = useRouter();
  const [name, setName] = useState(user.name || "");
  const [headline, setHeadline] = useState(user.headline || "");
  const [targetRole, setTargetRole] = useState(user.targetRole || "");
  const [bio, setBio] = useState(user.bio || "");
  const [location, setLocation] = useState(user.location || "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Your name needs at least 2 characters.");
      return;
    }
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      const updated = await api.updateMe({
        name: name.trim(),
        headline: headline.trim(),
        targetRole: targetRole.trim(),
        bio: bio.trim(),
        location: location.trim(),
      });
      setUser({ ...user, ...updated });
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your profile. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "min-h-12 w-full rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink placeholder:text-faint";

  return (
    <AppShell>
      <div className="fade-up">
        <header>
          <h1 className="text-[25px] font-extrabold tracking-tight">Settings</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            Your public profile is your verified portfolio — make it recruiter-ready.
          </p>
        </header>

        {(
          <div className="mt-5 flex items-center gap-3.5 rounded-[20px] border border-line bg-card p-4">
            <Avatar name={user.name} username={user.username} avatarUrl={user.avatarUrl} avatarColor={user.avatarColor} size={52} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-extrabold">{user.name}</p>
              <p className="truncate text-[13px] text-faint">
                @{user.username}
                {user.email ? ` · ${user.email}` : ""}
              </p>
            </div>
            <Link
              href={`/profile/${user.username}`}
              className="shrink-0 rounded-xl border border-teal/40 bg-teal/15 px-3.5 py-2.5 text-[13px] font-extrabold text-teal active:scale-95"
            >
              View profile
            </Link>
          </div>
        )}

        <form onSubmit={save} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm font-bold">
              Full name
            </label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={inputClass} />
          </div>
          <div>
            <label htmlFor="headline" className="mb-1.5 block text-sm font-bold">
              Headline
            </label>
            <input
              id="headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Aspiring Full-Stack Developer"
              maxLength={90}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="targetRole" className="mb-1.5 block text-sm font-bold">
              Target role
            </label>
            <input
              id="targetRole"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Open to junior roles"
              maxLength={90}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="bio" className="mb-1.5 block text-sm font-bold">
              Bio
            </label>
            <textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Learning in public, one proven concept at a time…"
              rows={4}
              maxLength={400}
              className={`${inputClass} resize-y py-3.5 leading-relaxed`}
            />
            <p className="mt-1.5 text-right text-xs text-faint">{bio.length}/400</p>
          </div>
          <div>
            <label htmlFor="location" className="mb-1.5 block text-sm font-bold">
              Location
            </label>
            <input
              id="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Country"
              maxLength={80}
              className={inputClass}
            />
          </div>

          {error && (
            <p className="rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
              {error}
            </p>
          )}
          {saved && (
            <p className="flex items-center gap-2 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-3 text-sm font-bold text-teal" role="status">
              <Icon name="check" size={17} /> Profile saved. Your portfolio is up to date.
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3.5 font-extrabold text-[#03211c] transition active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save profile"}
          </button>
        </form>


        <PushSection />

        <div className="mt-8 rounded-[20px] border border-line bg-card p-5">
          <h2 className="font-extrabold">Account</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Logging out only ends this session on this device. Your progress, streak and verified
            skills stay safe.
          </p>
          <button
            onClick={() => {
              logout();
              router.replace("/");
            }}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-rose/45 bg-rose/10 px-5 py-3 font-extrabold text-rose transition active:scale-[0.98]"
          >
            <Icon name="logout" size={18} /> Log out
          </button>
        </div>
      </div>
    </AppShell>
  );
}


function PushSection() {
  const [state, setState] = useState<PushState | "loading">("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    pushState().then(setState).catch(() => setState("unsupported"));
  }, []);

  async function toggle() {
    setBusy(true);
    setNote("");
    try {
      setState(state === "subscribed" ? await unsubscribePush() : await subscribePush());
    } catch {
      setNote("Could not change notification settings. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setNote("");
    try {
      const res = await api.pushTest();
      setNote(
        res.sent > 0
          ? "Test reminder sent — check your notifications."
          : res.message || "No device received it yet. Turn reminders on first.",
      );
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Could not send a test reminder.");
    } finally {
      setBusy(false);
    }
  }

  const copy: Record<string, string> = {
    loading: "Checking this device…",
    unsupported: "This browser does not support push notifications. Installing Kovimera to your home screen may help.",
    "not-configured": "Reminders are not switched on for this server yet. Everything else works as normal.",
    denied: "Notifications are blocked for Kovimera in your browser settings. Allow them there to get reminders.",
    subscribed: "On — you will get revision-due and streak reminders on this device.",
    unsubscribed: "Off — turn on to get revision-due and streak reminders on this device.",
  };

  return (
    <div className="mt-8 rounded-[20px] border border-line bg-card p-5">
      <h2 className="flex items-center gap-2 font-extrabold">
        <Icon name="bell" size={18} /> Reminders
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">{copy[state]}</p>
      {(state === "subscribed" || state === "unsubscribed") && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={toggle}
            className={`flex min-h-12 items-center justify-center rounded-2xl px-5 py-3 font-extrabold transition active:scale-[0.98] disabled:opacity-60 ${
              state === "subscribed"
                ? "border border-line-2 text-muted"
                : "bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
            }`}
          >
            {busy ? "Working…" : state === "subscribed" ? "Turn off reminders" : "Turn on reminders"}
          </button>
          {state === "subscribed" && (
            <button
              type="button"
              disabled={busy}
              onClick={sendTest}
              className="flex min-h-12 items-center justify-center rounded-2xl border border-teal/40 bg-teal/10 px-5 py-3 font-extrabold text-teal transition active:scale-[0.98] disabled:opacity-60"
            >
              Send test reminder
            </button>
          )}
        </div>
      )}
      {note && <p className="mt-3 text-sm font-semibold text-muted" role="status">{note}</p>}
    </div>
  );
}
