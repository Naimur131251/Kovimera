"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { errorMessage, phase3, type LiveSession } from "@/lib/phase3";
import { StatusBadge, sessionTimeLabel } from "@/components/live-bits";
import { Icon, VerifiedBadge } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import {
  Avatar,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  MentorBadge,
  SectionLabel,
  ghostBtn,
  inputClass,
  primaryBtn,
} from "@/components/ui";

export default function LivePage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<LiveSession[] | null>(null);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(() => {
    phase3
      .liveSessions()
      .then((list) => {
        setSessions(list);
        setError("");
      })
      .catch((e: unknown) => {
        setSessions([]);
        setError(errorMessage(e, "Could not load live sessions. Please try again."));
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const live = (sessions || []).filter((s) => s.status === "live");
  const upcoming = (sessions || []).filter((s) => s.status === "upcoming");
  const ended = (sessions || []).filter((s) => s.status === "ended");

  return (
    <AppShell wide>
      <MobileTopBar />
      <div className="fade-up">
        <header className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[25px] font-extrabold tracking-tight">Live Sessions</h1>
            <p className="mt-1 text-[13.5px] text-muted">
              Learn together in real time — free video room and live chat in every session.
            </p>
          </div>
          <button onClick={() => setShowCreate((v) => !v)} className={primaryBtn} aria-expanded={showCreate}>
            <Icon name="radio" size={18} /> Host
          </button>
        </header>

        {showCreate && (
          <CreateSessionForm
            onCreated={(session) => {
              setSessions((prev) => [session, ...(prev || [])]);
              setShowCreate(false);
              router.push(`/live/${session.id}`);
            }}
            onCancel={() => setShowCreate(false)}
          />
        )}

        {sessions === null ? (
          <Loading label="Loading live sessions…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState message={error} onRetry={() => { setError(""); load(); }} />
          </div>
        ) : sessions.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              title="No live sessions yet"
              body="Host the first one — teach a concept, run a study room, or review projects together. The video room is free."
              action={
                <button onClick={() => setShowCreate(true)} className={primaryBtn}>
                  <Icon name="radio" size={18} /> Host a session
                </button>
              }
            />
          </div>
        ) : (
          <>
            <SessionGroup title="Live now" sessions={live} />
            <SessionGroup title="Coming up" sessions={upcoming} />
            <SessionGroup title="Ended" sessions={ended} />
          </>
        )}
      </div>
    </AppShell>
  );
}

function SessionGroup({ title, sessions }: { title: string; sessions: LiveSession[] }) {
  if (sessions.length === 0) return null;
  return (
    <section className="mt-7" aria-label={title}>
      <SectionLabel>{title}</SectionLabel>
      <div className="mt-2.5 space-y-3">
        {sessions.map((session) => (
          <article
            key={session.id}
            className={`rounded-[20px] border bg-card p-4 sm:p-5 ${
              session.status === "live" ? "border-rose/45" : "border-line"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={session.status} />
              {session.topic && <Chip>{session.topic}</Chip>}
              {session.joined && <Chip tone="grey">You joined</Chip>}
              {session.isHost && <Chip tone="gold">You host</Chip>}
              <span className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] font-bold text-faint">
                <Icon name="users" size={15} /> {session.participantCount.toLocaleString()} joined
              </span>
            </div>
            <h2 className="mt-2.5 text-[17px] font-extrabold leading-snug">{session.title}</h2>
            {session.description && (
              <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-muted">
                {session.description}
              </p>
            )}
            <div className="mt-3.5 flex flex-wrap items-center gap-3">
              <Link href={`/profile/${session.host.username}`} className="flex min-w-0 items-center gap-2.5">
                <Avatar
                  name={session.host.name}
                  username={session.host.username}
                  avatarUrl={session.host.avatarUrl}
                  avatarColor={session.host.avatarColor}
                  size={34}
                />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-extrabold">
                    {session.host.name}
                    {session.host.verified && <VerifiedBadge size={13} />}
                    {session.host.role === "mentor" && <MentorBadge />}
                  </span>
                  <span className="block text-[12px] font-semibold text-faint">
                    {sessionTimeLabel(session) || "Host"}
                  </span>
                </span>
              </Link>
              <Link
                href={`/live/${session.id}`}
                className={`ml-auto ${session.status === "live" ? primaryBtn : ghostBtn}`}
              >
                {session.status === "live" ? (
                  <>
                    <Icon name="video" size={17} /> Join live
                  </>
                ) : session.status === "ended" ? (
                  "View session"
                ) : (
                  <>
                    Open room <Icon name="arrowRight" size={16} />
                  </>
                )}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CreateSessionForm({
  onCreated,
  onCancel,
}: {
  onCreated: (session: LiveSession) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [startNow, setStartNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    if (!startNow && !startsAt) {
      setError("Pick a date and time, or choose “Start now”.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const session = await phase3.createLiveSession({
        title: title.trim(),
        topic: topic.trim() || undefined,
        description: description.trim() || undefined,
        startsAt: startNow ? new Date().toISOString() : new Date(startsAt).toISOString(),
        startNow,
      });
      onCreated(session);
    } catch (err) {
      setError(errorMessage(err, "Could not create your session. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="pop-in mt-4 rounded-[22px] border border-teal/35 bg-card p-5"
      aria-label="Host a live session"
    >
      <h2 className="text-[17px] font-extrabold">Host a live session</h2>
      <p className="mt-1 text-[13px] text-muted">
        You get a free video room (Jitsi) plus live chat. No setup, no cost.
      </p>
      <div className="mt-4 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-extrabold">Title *</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. React hooks — live doubt clearing"
            required
            maxLength={120}
            className={inputClass}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-extrabold">Topic</span>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. React, JavaScript, Career"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-extrabold">Starts at</span>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              disabled={startNow}
              className={`${inputClass} disabled:opacity-45`}
            />
          </label>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-extrabold">Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What will you cover? Who should join?"
            rows={3}
            className={`${inputClass} py-3 leading-relaxed`}
          />
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-line-2 bg-navy/50 px-4 py-3">
          <input
            type="checkbox"
            checked={startNow}
            onChange={(e) => setStartNow(e.target.checked)}
            className="h-5 w-5 accent-[#2dd4bf]"
          />
          <span className="text-[14px] font-bold">
            Start now
            <span className="block text-[12.5px] font-semibold text-faint">
              Go live immediately instead of scheduling.
            </span>
          </span>
        </label>
      </div>
      {error && (
        <p className="mt-4 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
          {error}
        </p>
      )}
      <div className="mt-5 flex gap-2.5">
        <button type="button" onClick={onCancel} className={`${ghostBtn} flex-1`}>
          Cancel
        </button>
        <button type="submit" disabled={!title.trim() || busy} className={`${primaryBtn} flex-[2]`}>
          <Icon name="radio" size={18} />
          {busy ? "Creating…" : startNow ? "Go live now" : "Schedule session"}
        </button>
      </div>
    </form>
  );
}
