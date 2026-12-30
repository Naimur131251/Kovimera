"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  errorMessage,
  phase3,
  type MentorChatSummary,
  type MentorMessage,
} from "@/lib/phase3";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { Chip, Loading, SectionLabel, ghostBtn, inputClass, primaryBtn, timeAgo } from "@/components/ui";

const starters = [
  "Explain this concept like I am five, then give me one example.",
  "I am stuck — give me a small hint, not the answer.",
  "Quiz me with one question on this topic.",
  "What mistake do beginners make here most often?",
];

export default function MentorPage() {
  return (
    <Suspense
      fallback={
        <AppShell wide>
          <Loading label="Opening your AI mentor…" />
        </AppShell>
      }
    >
      <MentorInner />
    </Suspense>
  );
}

function MentorInner() {
  const searchParams = useSearchParams();
  const conceptParam = searchParams.get("concept") || "";

  const [conceptSlug, setConceptSlug] = useState(conceptParam);
  const [chatId, setChatId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<MentorMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [hintLevel, setHintLevel] = useState(0);
  const [canShowAnswer, setCanShowAnswer] = useState(false);
  const [mode, setMode] = useState<string | undefined>(undefined);
  const [revealed, setRevealed] = useState("");
  const [pastChats, setPastChats] = useState<MentorChatSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const loadPast = useCallback(() => {
    phase3
      .mentorChats()
      .then(setPastChats)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadPast();
  }, [loadPast]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, revealed]);

  function newChat() {
    setChatId(undefined);
    setMessages([]);
    setHintLevel(0);
    setCanShowAnswer(false);
    setRevealed("");
    setError("");
  }

  async function openChat(summary: MentorChatSummary) {
    setError("");
    try {
      const chat = await phase3.mentorChatById(summary.id);
      setChatId(chat.id);
      setMessages(chat.messages);
      setHintLevel(chat.hintLevel || 0);
      setCanShowAnswer(chat.canShowAnswer);
      setRevealed("");
      if (chat.conceptSlug) setConceptSlug(chat.conceptSlug);
    } catch (e) {
      setError(errorMessage(e, "Could not open that chat. Try again."));
    }
  }

  async function send(text?: string) {
    const message = (text ?? draft).trim();
    if (!message || busy) return;
    setBusy(true);
    setError("");
    setMessages((prev) => [...prev, { role: "user", text: message }]);
    setDraft("");
    try {
      const res = await phase3.mentorChat({
        message,
        conceptSlug: conceptSlug.trim() || undefined,
        chatId,
      });
      if (res.chatId) setChatId(res.chatId);
      setMessages((prev) => [...prev, { role: "mentor", text: res.reply }]);
      setHintLevel(res.hintLevel);
      setCanShowAnswer(res.canShowAnswer);
      if (res.mode) setMode(res.mode);
      loadPast();
    } catch (e) {
      setError(errorMessage(e, "Your mentor could not reply. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  async function reveal() {
    if (!chatId || !canShowAnswer || revealing) return;
    setRevealing(true);
    setError("");
    try {
      const answer = await phase3.mentorReveal(chatId);
      setRevealed(answer);
      if (answer) {
        setMessages((prev) => [...prev, { role: "mentor", text: answer }]);
      }
    } catch (e) {
      setError(errorMessage(e, "Could not reveal the answer yet. Try one more hint first."));
    } finally {
      setRevealing(false);
    }
  }

  const modeLabel =
    mode && /gemini|ai/i.test(mode) ? "Gemini AI" : mode ? "Guided hints" : "Guided hints";

  return (
    <AppShell wide>
      <MobileTopBar />
      <div className="fade-up">
        <header className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[16px] bg-gradient-to-br from-teal to-teal-dark text-[#03211c]">
            <Icon name="bot" size={26} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2 text-[25px] font-extrabold tracking-tight">
              AI Mentor
              <Chip tone={modeLabel === "Gemini AI" ? "gold" : "teal"}>
                <Icon name="spark" size={12} /> {modeLabel}
              </Chip>
            </h1>
            <p className="mt-1 text-[13.5px] text-muted">
              Hints first, answers last — so the concept actually sticks.
            </p>
          </div>
          <button onClick={newChat} className={ghostBtn}>
            <Icon name="plus" size={17} /> New chat
          </button>
        </header>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_240px]">
          <section className="rounded-[22px] border border-line bg-card p-4 sm:p-5" aria-label="Mentor chat">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-extrabold">
                Concept you are learning (optional)
              </span>
              <input
                value={conceptSlug}
                onChange={(e) => setConceptSlug(e.target.value)}
                placeholder="e.g. javascript-closures — or leave empty and just ask"
                className={inputClass}
              />
            </label>
            {conceptSlug.trim() && (
              <p className="mt-2 text-[12.5px] font-semibold text-faint">
                Mentor is focused on{" "}
                <Link href={`/lesson/${conceptSlug.trim()}`} className="font-extrabold text-teal hover:underline">
                  {conceptSlug.trim()}
                </Link>
                . Clear the box to ask anything.
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-navy/50 px-4 py-3">
              <span className="text-[12.5px] font-extrabold uppercase tracking-wide text-faint">
                Hint level
              </span>
              <span className="flex items-center gap-1.5" aria-label={`Hint level ${hintLevel}`}>
                {[1, 2, 3].map((step) => (
                  <span
                    key={step}
                    className={`h-2.5 w-7 rounded-full ${
                      hintLevel >= step ? "bg-gradient-to-r from-gold-dark to-gold" : "bg-[rgba(148,190,233,0.2)]"
                    }`}
                  />
                ))}
              </span>
              <span className="text-[13px] font-bold text-muted">
                {hintLevel <= 0
                  ? "No hints yet — ask your first question."
                  : hintLevel >= 3
                    ? "Deep hints unlocked."
                    : `Level ${hintLevel} of 3 — keep thinking.`}
              </span>
              <button
                onClick={reveal}
                disabled={!chatId || !canShowAnswer || revealing || Boolean(revealed)}
                className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-gold/50 bg-gold/10 px-3.5 py-2 text-[13px] font-extrabold text-gold transition active:scale-95 disabled:opacity-40"
                title={
                  canShowAnswer
                    ? "Show the full answer"
                    : "Try a few hints first — the answer unlocks as you think"
                }
              >
                <Icon name="eye" size={16} />
                {revealed ? "Answer revealed" : revealing ? "Revealing…" : "Reveal answer"}
              </button>
            </div>
            {!canShowAnswer && messages.length > 0 && !revealed && (
              <p className="mt-2 text-[12.5px] font-semibold text-faint">
                Reveal unlocks after you have worked through the hints — that struggle is where learning happens.
              </p>
            )}

            <div className="no-scrollbar mt-4 max-h-[480px] min-h-[220px] space-y-3 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <div className="py-2">
                  <p className="text-[14.5px] leading-relaxed text-muted">
                    Ask anything about the concept — your mentor will guide you with hints instead of
                    handing over the answer. Try one of these:
                  </p>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {starters.map((starter) => (
                      <button
                        key={starter}
                        onClick={() => send(starter)}
                        disabled={busy}
                        className="rounded-full border border-line-2 bg-navy/60 px-3.5 py-2 text-left text-[13px] font-bold text-muted transition hover:border-teal/50 hover:text-ink active:scale-95 disabled:opacity-50"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message, i) => (
                  <div key={i} className={`flex gap-2.5 ${message.role === "user" ? "flex-row-reverse" : ""}`}>
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                        message.role === "user"
                          ? "bg-teal/20 text-teal"
                          : "bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
                      }`}
                      aria-hidden="true"
                    >
                      <Icon name={message.role === "user" ? "user" : "bot"} size={18} />
                    </span>
                    <div
                      className={`min-w-0 max-w-[85%] rounded-2xl px-4 py-3 ${
                        message.role === "user"
                          ? "rounded-tr-md bg-teal/15"
                          : "rounded-tl-md bg-navy/60"
                      }`}
                    >
                      <p className="text-[12px] font-extrabold uppercase tracking-wide text-faint">
                        {message.role === "user" ? "You" : "AI Mentor"}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-[#e6eefb]">
                        {message.text}
                      </p>
                    </div>
                  </div>
                ))
              )}
              {busy && (
                <p className="flex items-center gap-2 text-sm font-semibold text-muted" role="status">
                  <span className="live-dot h-2 w-2 rounded-full bg-teal" /> Mentor is thinking…
                </p>
              )}
              <div ref={endRef} />
            </div>

            {error && (
              <p className="mt-3 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
                {error}
              </p>
            )}

            <form
              className="mt-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label className="sr-only" htmlFor="mentor-input">
                Ask your mentor
              </label>
              <textarea
                id="mentor-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder="Ask your mentor… (Enter to send)"
                rows={2}
                className="min-h-12 min-w-0 flex-1 resize-none rounded-2xl border border-line-2 bg-navy/60 px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-faint"
              />
              <button
                type="submit"
                disabled={!draft.trim() || busy}
                aria-label="Send to mentor"
                className="grid h-12 w-12 shrink-0 place-items-center self-end rounded-full bg-gradient-to-br from-teal to-teal-dark text-[#03211c] transition active:scale-95 disabled:opacity-45"
              >
                <Icon name="send" size={20} />
              </button>
            </form>
          </section>

          <aside aria-label="Past mentor chats">
            <SectionLabel>Past chats</SectionLabel>
            {pastChats.length === 0 ? (
              <p className="mt-2.5 rounded-2xl border border-dashed border-line-2 bg-card/60 p-4 text-[13px] leading-relaxed text-muted">
                Your mentor chats will appear here so you can reopen them anytime.
              </p>
            ) : (
              <div className="mt-2.5 overflow-hidden rounded-[20px] border border-line bg-card">
                {pastChats.map((chat) => (
                  <button
                    key={chat.id}
                    onClick={() => openChat(chat)}
                    aria-current={chat.id === chatId ? "true" : undefined}
                    className={`block w-full border-b border-line px-4 py-3 text-left transition last:border-b-0 active:scale-[0.99] ${
                      chat.id === chatId ? "bg-teal/10" : "hover:bg-card-2/60"
                    }`}
                  >
                    <span className="line-clamp-2 block text-[13.5px] font-extrabold leading-snug">
                      {chat.title}
                    </span>
                    <span className="mt-1 block text-[12px] font-semibold text-faint">
                      {chat.conceptSlug ? `${chat.conceptSlug} · ` : ""}
                      {chat.updatedAt ? timeAgo(chat.updatedAt) : ""}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <Link href="/mentors" className={`${primaryBtn} mt-4 w-full`}>
              <Icon name="graduation" size={17} /> Human mentors
            </Link>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
