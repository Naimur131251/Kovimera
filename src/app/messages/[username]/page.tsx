"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { ChatMessage, PostAuthor } from "@/lib/types";
import { Icon, VerifiedBadge } from "@/components/icons";
import { AppShell } from "@/components/shell";
import { Avatar, ErrorState, Loading, MentorBadge, agoLabel } from "@/components/ui";
import { ConfirmDialog } from "@/components/confirm-dialog";

const starters = [
  "Hi! Want to be study buddies? 👋",
  "What are you learning this week?",
  "I just finished a lesson — your turn!",
];

export default function ChatPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const [other, setOther] = useState<PostAuthor | null>(null);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [messageToDelete, setMessageToDelete] = useState<ChatMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [deleteMessageError, setDeleteMessageError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const firstLoad = useRef(true);
  const tmpCounter = useRef(0);

  const load = useCallback(
    (silent = false) =>
      api
        .conversation(username)
        .then((data) => {
          setOther(data.user);
          setMessages((prev) => {
            if (!prev) return data.messages;
            const serverIds = new Set(data.messages.map((m) => m.id));
            const pending = prev.filter((m) => m.id.startsWith("tmp-") && !serverIds.has(m.id));
            return [
              ...data.messages,
              ...pending.filter(
                (p) => !data.messages.some((m) => m.fromMe && m.text === p.text),
              ),
            ];
          });
          if (!silent) setError("");
        })
        .catch((e: unknown) => {
          if (!silent) {
            setMessages([]);
            setError(
              e instanceof ApiError
                ? e.status === 404
                  ? `We couldn't find a learner called “${username}”.`
                  : e.message
                : "Could not load this conversation.",
            );
          }
        }),
    [username],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!messages) return;
    bottomRef.current?.scrollIntoView({ behavior: firstLoad.current ? "auto" : "smooth", block: "end" });
    firstLoad.current = false;
  }, [messages?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(raw: string) {
    const body = raw.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError("");
    tmpCounter.current += 1;
    const optimistic: ChatMessage = {
      id: `tmp-${tmpCounter.current}`,
      fromMe: true,
      text: body,
    };
    setMessages((prev) => [...(prev || []), optimistic]);
    setText("");
    try {
      const saved = await api.sendMessage(username, body);
      setMessages((prev) =>
        prev ? prev.map((m) => (m.id === optimistic.id ? saved : m)) : [saved],
      );
    } catch (e) {
      setMessages((prev) => (prev ? prev.filter((m) => m.id !== optimistic.id) : prev));
      setText(body);
      setSendError(e instanceof ApiError ? e.message : "Message didn't send. Try again.");
    } finally {
      setSending(false);
    }
  }

  async function deleteMessage() {
    if (!messageToDelete || deletingMessage) return;
    setDeletingMessage(true);
    setDeleteMessageError("");
    try {
      await api.deleteMessage(username, messageToDelete.id);
      // Match the server tombstone so the next poll shows the same state.
      setMessages((prev) =>
        prev
          ? prev.map((m) =>
              m.id === messageToDelete.id ? { ...m, deleted: true, text: "" } : m,
            )
          : prev,
      );
      setMessageToDelete(null);
    } catch (e) {
      setDeleteMessageError(
        e instanceof ApiError ? e.message : "Could not unsend this message. Try again.",
      );
    } finally {
      setDeletingMessage(false);
    }
  }

  return (
    <AppShell>
      <div className="fade-up flex min-h-[calc(100dvh-220px)] flex-col lg:min-h-[calc(100dvh-160px)]">
        <header className="flex items-center gap-3">
          <Link
            href="/messages"
            aria-label="Back to messages"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-card active:scale-95"
          >
            <Icon name="back" size={20} />
          </Link>
          {other ? (
            <Link href={`/profile/${other.username}`} className="flex min-w-0 items-center gap-2.5">
              <Avatar name={other.name} username={other.username} avatarUrl={other.avatarUrl} avatarColor={other.avatarColor} size={42} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[16px] font-extrabold">
                  {other.name}
                  {other.verified && <VerifiedBadge size={14} />}
                  {other.role === "mentor" && <MentorBadge />}
                </span>
                <span className="block truncate text-[12px] font-semibold text-faint">
                  @{other.username}
                  {other.level !== undefined ? ` · Level ${other.level}` : ""}
                </span>
              </span>
            </Link>
          ) : (
            <h1 className="text-[18px] font-extrabold">@{username}</h1>
          )}
        </header>

        <div className="mt-4 flex-1 pb-44 lg:pb-32">
          {messages === null ? (
            <Loading label="Loading conversation…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setMessages(null); load(); }} />
          ) : messages.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-line-2 bg-card/60 p-6 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-teal/15 text-teal">
                <Icon name="message" size={26} />
              </span>
              <p className="mt-3 text-[15px] font-extrabold">Start the conversation</p>
              <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted">
                A friendly hello goes a long way. Pick a starter or write your own below.
              </p>
              <div className="mt-4 flex flex-col items-center gap-2">
                {starters.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    disabled={sending}
                    className="min-h-11 rounded-full border border-teal/40 bg-teal/10 px-4 py-2.5 text-[13.5px] font-bold text-teal transition active:scale-95 disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5" aria-live="polite">
              {messages.map((m) => (
                <div key={m.id} className={`flex items-center gap-1.5 ${m.fromMe ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[82%] px-4 py-2.5 sm:max-w-[70%] ${
                      m.fromMe
                        ? "rounded-[20px] rounded-br-md bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
                        : "rounded-[20px] rounded-bl-md border border-line bg-card text-ink"
                    }`}
                  >
                    {m.deleted ? (
                      <p className="flex items-center gap-1.5 text-[13.5px] font-semibold italic opacity-70">
                        <Icon name="trash" size={14} /> Message deleted
                      </p>
                    ) : (
                      <p className="whitespace-pre-wrap text-[14.5px] font-semibold leading-relaxed">{m.text}</p>
                    )}
                    {m.createdAt && (
                      <p className={`mt-1 text-right text-[10.5px] font-bold ${m.fromMe ? "text-[#03211c]/60" : "text-faint"}`}>
                        {agoLabel(m.createdAt)}
                      </p>
                    )}
                  </div>
                  {m.fromMe && !m.deleted && !m.id.startsWith("tmp-") && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteMessageError("");
                        setMessageToDelete(m);
                      }}
                      aria-label="Unsend your message"
                      title="Unsend your message"
                      className="grid min-h-9 min-w-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-rose/10 hover:text-rose focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-95"
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  )}
                </div>
              ))}
              <div ref={bottomRef} className="scroll-mb-56 lg:scroll-mb-40" aria-hidden="true" />
            </div>
          )}
        </div>

        {sendError && (
          <p className="mt-3 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-2.5 text-[13px] font-semibold text-rose" role="alert">
            {sendError}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className="sticky bottom-[100px] z-10 mt-4 flex gap-2 lg:bottom-4"
        >
          <label className="sr-only" htmlFor="chat-input">
            Message {other?.name || username}
          </label>
          <input
            id="chat-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            placeholder="Write a message…"
            className="min-h-12 flex-1 rounded-full border border-line-2 bg-card px-4 text-[15px] text-ink shadow-lg placeholder:text-faint"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            aria-label="Send message"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal to-teal-dark text-[#03211c] shadow-[0_10px_24px_rgba(45,212,191,0.35)] transition active:scale-90 disabled:opacity-45"
          >
            <Icon name="send" size={20} />
          </button>
        </form>
      </div>
      {messageToDelete && (
        <ConfirmDialog
          title="Unsend this message?"
          body="This message will be removed for both of you. This cannot be undone."
          confirmLabel="Unsend message"
          busy={deletingMessage}
          error={deleteMessageError}
          onConfirm={deleteMessage}
          onCancel={() => {
            if (!deletingMessage) setMessageToDelete(null);
          }}
        />
      )}
    </AppShell>
  );
}
