"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError, type SessionInfo } from "@/lib/api";
import { isStaff, tech } from "@/lib/tech";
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

        <SessionsSection />

        {isStaff(user.role) && <StaffSection role={user.role} />}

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
    "not-configured": "Revision and streak reminders will appear here when they are ready for your device.",
    denied: "Notifications are blocked for Kovimera in your browser settings. Allow them there to get reminders.",
    subscribed: "On — you will get revision-due and streak reminders on this device.",
    unsubscribed: "Off — turn on to get revision-due and streak reminders on this device.",
  };

  // Until push is configured on the server (VAPID keys), keep this section
  // hidden entirely so Settings never looks unfinished.
  if (state === "loading" || state === "not-configured" || state === "unsupported") return null;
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


/** Phase 5: signed-in devices for this account. */
function SessionsSection() {
  const [sessions, setSessions] = useState<SessionInfo[] | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    api
      .sessions()
      .then(setSessions)
      .catch((err: unknown) =>
        setError(
          err instanceof ApiError && err.status === 404
            ? "Device sessions will appear here after the server update."
            : err instanceof ApiError
              ? err.message
              : "Could not load your sessions.",
        ),
      );
  }, []);

  async function revoke(id: string) {
    setBusyId(id);
    setNote("");
    try {
      await api.revokeSession(id);
      setSessions((prev) => (prev || []).filter((item) => item.id !== id));
      setNote("That device has been signed out.");
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Could not sign out that device.");
    } finally {
      setBusyId("");
    }
  }

  async function logoutOthers() {
    setBusyId("others");
    setNote("");
    try {
      await api.logoutOthers();
      setSessions((prev) => (prev || []).filter((item) => item.current));
      setNote("All other devices have been signed out. This device stays signed in.");
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Could not sign out other devices.");
    } finally {
      setBusyId("");
    }
  }

  const formatDate = (iso?: string) =>
    iso
      ? new Date(iso).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "";

  return (
    <div className="mt-8 rounded-[20px] border border-line bg-card p-5">
      <h2 className="flex items-center gap-2 font-extrabold">
        <Icon name="shield" size={18} /> Signed-in devices
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        Every device signed in to your account. Sign out anything you do not recognise.
      </p>

      {sessions === null && !error ? (
        <p className="mt-4 text-sm text-muted">Loading devices…</p>
      ) : error ? (
        <p className="mt-4 text-sm font-semibold text-muted" role="status">
          {error}
        </p>
      ) : sessions && sessions.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No active sessions found for this account.</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-line">
            {(sessions || []).map((session) => (
              <li key={session.id} className="flex items-center gap-3 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-teal/15 text-teal">
                  <Icon name="user" size={19} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 text-[14.5px] font-extrabold">
                    {session.deviceName}
                    {session.current && (
                      <span className="rounded-full bg-teal/15 px-2 py-0.5 text-[11px] font-extrabold text-teal">
                        This device
                      </span>
                    )}
                  </span>
                  <span className="block text-[12.5px] text-faint">
                    {session.createdAt ? `Signed in ${formatDate(session.createdAt)}` : ""}
                    {session.lastSeenAt ? ` · Last active ${formatDate(session.lastSeenAt)}` : ""}
                  </span>
                </span>
                {!session.current && (
                  <button
                    type="button"
                    disabled={busyId === session.id}
                    onClick={() => revoke(session.id)}
                    className="shrink-0 rounded-xl border border-rose/45 bg-rose/10 px-3 py-2 text-[12.5px] font-extrabold text-rose transition active:scale-95 disabled:opacity-60"
                  >
                    {busyId === session.id ? "Signing out…" : "Sign out"}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {(sessions || []).some((item) => !item.current) && (
            <button
              type="button"
              disabled={busyId === "others"}
              onClick={logoutOthers}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line-2 px-5 py-3 font-extrabold text-muted transition hover:text-ink active:scale-[0.98] disabled:opacity-60"
            >
              {busyId === "others" ? "Signing out…" : "Sign out all other devices"}
            </button>
          )}
        </>
      )}
      {note && (
        <p className="mt-3 text-sm font-semibold text-muted" role="status">
          {note}
        </p>
      )}
    </div>
  );
}

/** Phase 5 staff shortcuts: content panel + quick topic-video setter. */
function StaffSection({ role }: { role?: string }) {
  const [slug, setSlug] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const inputClass =
    "min-h-12 w-full rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink placeholder:text-faint";

  async function saveVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!slug.trim() || !videoUrl.trim()) {
      setError("Enter both the topic slug and the video URL.");
      return;
    }
    setBusy(true);
    setError("");
    setNote("");
    try {
      await tech.setTopicVideo(slug.trim(), videoUrl.trim());
      setNote(`Video saved for “${slug.trim()}”. Learners will see it on the topic page.`);
      setVideoUrl("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save the video. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 rounded-[20px] border border-gold/40 bg-card p-5">
      <h2 className="flex items-center gap-2 font-extrabold">
        <Icon name="shield" size={18} className="text-gold" /> Staff · {role}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        Add tracks, topics, videos, exams and cheat sheets in the Content Panel.
      </p>
      <Link
        href="/admin/content"
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#fcd34d] to-gold-dark px-5 py-3 font-extrabold text-[#2b1a00] transition active:scale-[0.98]"
      >
        <Icon name="layers" size={18} /> Open Content Panel
      </Link>

      <form onSubmit={saveVideo} noValidate className="mt-5 space-y-3 border-t border-line pt-5">
        <p className="text-sm font-extrabold">Quick-set a topic video</p>
        <div>
          <label htmlFor="staff-topic-slug" className="mb-1.5 block text-sm font-bold">
            Topic slug
          </label>
          <input
            id="staff-topic-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="e.g. html-intro"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="staff-video-url" className="mb-1.5 block text-sm font-bold">
            YouTube video URL
          </label>
          <input
            id="staff-video-url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            inputMode="url"
            className={inputClass}
          />
        </div>
        {error && (
          <p className="text-[13px] font-semibold text-rose" role="alert">
            {error}
          </p>
        )}
        {note && (
          <p className="flex items-center gap-2 text-[13px] font-bold text-teal" role="status">
            <Icon name="check" size={15} /> {note}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="flex min-h-12 w-full items-center justify-center rounded-2xl border border-teal/45 bg-teal/10 px-5 py-3 font-extrabold text-teal transition active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save video"}
        </button>
      </form>
    </div>
  );
}
