"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  errorMessage,
  phase3,
  type LiveMessage,
  type LiveSession,
} from "@/lib/phase3";
import { useAuth } from "@/lib/auth";
import { Icon, VerifiedBadge } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { StatusBadge, sessionTimeLabel } from "@/components/live-bits";
import {
  Avatar,
  Chip,
  ErrorState,
  Loading,
  MentorBadge,
  PageHeader,
  SectionLabel,
  ghostBtn,
  primaryBtn,
  timeAgo,
} from "@/components/ui";

export default function LiveRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const [session, setSession] = useState<LiveSession | null>(null);
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [error, setError] = useState("");
  const [chatError, setChatError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState("");
  const [draft, setDraft] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const messageCountRef = useRef(0);

  const loadSession = useCallback(() => {
    phase3
      .liveSession(id)
      .then((s) => {
        setSession(s);
        setError("");
      })
      .catch((e: unknown) =>
        setError(errorMessage(e, "Could not load this live session. Please try again.")),
      );
  }, [id]);

  const loadMessages = useCallback(() => {
    phase3
      .liveMessages(id)
      .then((list) => {
        setMessages(list);
        setChatError("");
      })
      .catch((e: unknown) =>
        setChatError(errorMessage(e, "Live chat is not loading right now.")),
      );
  }, [id]);

  useEffect(() => {
    loadSession();
    loadMessages();
  }, [loadSession, loadMessages]);

  // Poll chat (and session state) while the room is open.
  useEffect(() => {
    const timer = window.setInterval(() => {
      loadMessages();
      loadSession();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [loadMessages, loadSession]);

  useEffect(() => {
    if (messages.length > messageCountRef.current) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    messageCountRef.current = messages.length;
  }, [messages.length]);

  async function act(action: "join" | "start" | "end") {
    if (busy) return;
    setBusy(action);
    setActionError("");
    try {
      setSession(await phase3.liveAction(id, action));
    } catch (e) {
      setActionError(errorMessage(e, "That did not work. Please try again."));
    } finally {
      setBusy("");
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || busy === "send") return;
    setBusy("send");
    setChatError("");
    try {
      const created = await phase3.sendLiveMessage(id, body);
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created],
      );
      setDraft("");
    } catch (err) {
      setChatError(errorMessage(err, "Could not send your message."));
    } finally {
      setBusy("");
    }
  }

  return (
    <AppShell wide>
      <MobileTopBar />
      <div className="fade-up">
        <PageHeader title="Live room" backHref="/live" />

        {session === null && !error ? (
          <Loading label="Opening the live room…" />
        ) : error && !session ? (
          <div className="mt-5">
            <ErrorState message={error} onRetry={loadSession} />
          </div>
        ) : session ? (
          <>
            <section
              className={`mt-4 rounded-[22px] border bg-card p-5 ${
                session.status === "live" ? "border-rose/45" : "border-line"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={session.status} />
                {session.topic && <Chip>{session.topic}</Chip>}
                {session.isHost && <Chip tone="gold">You host</Chip>}
                <span className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] font-bold text-faint">
                  <Icon name="users" size={15} /> {session.participantCount.toLocaleString()} joined
                </span>
              </div>
              <h2 className="mt-3 text-[22px] font-extrabold leading-tight tracking-tight">
                {session.title}
              </h2>
              {session.description && (
                <p className="mt-2 whitespace-pre-wrap text-[14.5px] leading-relaxed text-muted">
                  {session.description}
                </p>
              )}
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-bold text-faint">
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="calendar" size={15} /> {sessionTimeLabel(session) || "Time to be announced"}
                </span>
                <span>
                  Hosted by{" "}
                  <Link href={`/profile/${session.host.username}`} className="text-teal hover:underline">
                    {session.host.name}
                  </Link>
                  {session.host.verified && <VerifiedBadge size={13} />}
                  {session.host.role === "mentor" && <MentorBadge />}
                </span>
              </p>

              <div className="mt-5 flex flex-wrap gap-2.5">
                {session.status !== "ended" && session.jitsiUrl && (
                  <a
                    href={session.jitsiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={primaryBtn}
                  >
                    <Icon name="video" size={18} /> Join video room
                    <Icon name="external" size={15} />
                  </a>
                )}
                {!session.joined && session.status !== "ended" && (
                  <button onClick={() => act("join")} disabled={Boolean(busy)} className={ghostBtn}>
                    <Icon name="users" size={17} /> {busy === "join" ? "Joining…" : "Join session"}
                  </button>
                )}
                {session.joined && session.status !== "ended" && (
                  <span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal/45 bg-teal/10 px-4 py-2.5 text-sm font-extrabold text-teal">
                    <Icon name="check" size={17} /> You are in
                  </span>
                )}
                {session.isHost && session.status === "upcoming" && (
                  <button onClick={() => act("start")} disabled={Boolean(busy)} className={primaryBtn}>
                    <Icon name="radio" size={18} /> {busy === "start" ? "Starting…" : "Start session"}
                  </button>
                )}
                {session.isHost && session.status === "live" && (
                  <button
                    onClick={() => act("end")}
                    disabled={Boolean(busy)}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose/50 bg-rose/10 px-4 py-2.5 text-sm font-extrabold text-rose transition active:scale-95 disabled:opacity-50"
                  >
                    <Icon name="x" size={17} /> {busy === "end" ? "Ending…" : "End session"}
                  </button>
                )}
              </div>
              {session.status !== "ended" && (
                <p className="mt-3 text-[12.5px] leading-relaxed text-faint">
                  Video runs on free Jitsi Meet in a new tab — no account or install needed. Keep this
                  tab open for live chat.
                </p>
              )}
              {session.status === "ended" && (
                <p className="mt-3 text-[13px] font-semibold text-muted">
                  This session has ended. The chat below stays as a recap.
                </p>
              )}
              {actionError && (
                <p className="mt-3 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
                  {actionError}
                </p>
              )}
            </section>

            {session.participants.length > 0 && (
              <section className="mt-6" aria-label="Participants">
                <SectionLabel>Participants · {session.participantCount}</SectionLabel>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {session.participants.map((person) => (
                    <Link
                      key={person.id || person.username}
                      href={`/profile/${person.username}`}
                      className="flex items-center gap-2 rounded-full border border-line bg-card py-1.5 pl-1.5 pr-3.5 transition hover:border-teal/45 active:scale-95"
                    >
                      <Avatar
                        name={person.name}
                        username={person.username}
                        avatarUrl={person.avatarUrl}
                        avatarColor={person.avatarColor}
                        size={28}
                      />
                      <span className="max-w-[140px] truncate text-[13px] font-extrabold">
                        {person.name}
                      </span>
                      {person.username === session.host.username && (
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wide text-gold">
                          Host
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className="mt-6 rounded-[22px] border border-line bg-card p-4 sm:p-5" aria-label="Live chat">
              <div className="flex items-center gap-2">
                <h3 className="text-[16px] font-extrabold">Live chat</h3>
                {session.status === "live" && (
                  <span className="live-dot h-2 w-2 rounded-full bg-rose" aria-hidden="true" />
                )}
                <span className="ml-auto text-[12px] font-semibold text-faint">Updates every few seconds</span>
              </div>

              <div className="no-scrollbar mt-4 max-h-[420px] space-y-3 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted">
                    No messages yet — say hello and ask your first question.
                  </p>
                ) : (
                  messages.map((message) => {
                    const mine = user && message.author.username === user.username;
                    return (
                      <div key={message.id} className={`flex gap-2.5 ${mine ? "flex-row-reverse" : ""}`}>
                        <Avatar
                          name={message.author.name}
                          username={message.author.username}
                          avatarUrl={message.author.avatarUrl}
                          avatarColor={message.author.avatarColor}
                          size={32}
                        />
                        <div
                          className={`min-w-0 max-w-[82%] rounded-2xl px-3.5 py-2.5 ${
                            mine
                              ? "rounded-tr-md bg-teal/15"
                              : "rounded-tl-md bg-navy/60"
                          }`}
                        >
                          <p className="text-[12.5px] font-extrabold">
                            {mine ? "You" : message.author.name}
                            {!mine && message.author.verified && <VerifiedBadge size={12} />}
                            <span className="ml-2 font-semibold text-faint">
                              {timeAgo(message.createdAt)}
                            </span>
                          </p>
                          <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[#e6eefb]">
                            {message.body}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {chatError && (
                <p className="mt-3 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
                  {chatError}
                </p>
              )}

              {session.status === "ended" ? (
                <p className="mt-4 rounded-xl border border-line bg-navy/50 px-4 py-3 text-center text-[13px] font-semibold text-muted">
                  Chat is closed — this session has ended.
                </p>
              ) : (
                <form onSubmit={send} className="mt-4 flex gap-2">
                  <label className="sr-only" htmlFor="live-chat-input">
                    Message the room
                  </label>
                  <input
                    id="live-chat-input"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Ask a question or cheer someone on…"
                    maxLength={500}
                    className="min-h-12 min-w-0 flex-1 rounded-full border border-line-2 bg-navy/60 px-4 text-[15px] text-ink placeholder:text-faint"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || busy === "send"}
                    aria-label="Send message"
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal to-teal-dark text-[#03211c] transition active:scale-95 disabled:opacity-45"
                  >
                    <Icon name="send" size={20} />
                  </button>
                </form>
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
