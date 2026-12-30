"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { errorMessage, phase3, type Reel, type ReelComment } from "@/lib/phase3";
import { Icon, VerifiedBadge } from "@/components/icons";
import { ReactionButton } from "@/components/reaction-button";
import { AppShell, MobileTopBar } from "@/components/shell";
import {
  Avatar,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  MentorBadge,
  ghostBtn,
  inputClass,
  primaryBtn,
  timeAgo,
} from "@/components/ui";

const gradients = [
  "linear-gradient(155deg,#0b1f3a,#0d9488 130%)",
  "linear-gradient(155deg,#155e8a,#7c3aed 135%)",
  "linear-gradient(155deg,#4a2c07,#b45309 60%,#155e8a 140%)",
  "linear-gradient(155deg,#065f46,#155e8a 130%)",
  "linear-gradient(155deg,#5b21b6,#db2777 140%)",
  "linear-gradient(155deg,#0b1f3a,#b45309 150%)",
];

function reelBackground(reel: Reel, index: number): string {
  if (reel.bg && (reel.bg.includes("gradient") || reel.bg.startsWith("#"))) return reel.bg;
  return gradients[index % gradients.length];
}

interface QuizResult {
  correct: boolean;
  explanation?: string;
  xpAwarded: number;
  choice: number;
}

export default function ReelsPage() {
  const [reels, setReels] = useState<Reel[] | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [panel, setPanel] = useState<{ reelId: string; kind: "comments" | "quiz" } | null>(null);
  const [comments, setComments] = useState<Record<string, ReelComment[] | "loading">>({});
  const [commentText, setCommentText] = useState("");
  const [quizResults, setQuizResults] = useState<Record<string, QuizResult>>({});
  const [busy, setBusy] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    phase3
      .reels()
      .then((list) => {
        setReels(list);
        setError("");
      })
      .catch((e: unknown) => {
        setReels([]);
        setError(errorMessage(e, "Could not load reels. Please try again."));
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Arrow keys move between reels (unless typing somewhere).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const el = scrollerRef.current;
      if (!el) return;
      e.preventDefault();
      el.scrollBy({ top: (e.key === "ArrowDown" ? 1 : -1) * el.clientHeight, behavior: "smooth" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function patchReel(id: string, patch: Partial<Reel>) {
    setReels((prev) => (prev ? prev.map((r) => (r.id === id ? { ...r, ...patch } : r)) : prev));
  }

  async function toggleLike(reel: Reel) {
    const next = !reel.liked;
    patchReel(reel.id, { liked: next, likeCount: reel.likeCount + (next ? 1 : -1) });
    try {
      const res = await phase3.likeReel(reel.id);
      patchReel(reel.id, { liked: res.liked, likeCount: res.likeCount });
    } catch (e) {
      patchReel(reel.id, { liked: reel.liked, likeCount: reel.likeCount });
      setToast(errorMessage(e, "Could not update your like. Try again."));
    }
  }

  async function toggleSave(reel: Reel) {
    const next = !reel.saved;
    patchReel(reel.id, { saved: next, saveCount: reel.saveCount + (next ? 1 : -1) });
    try {
      const res = await phase3.saveReel(reel.id);
      patchReel(reel.id, { saved: res.saved, saveCount: res.saveCount });
    } catch (e) {
      patchReel(reel.id, { saved: reel.saved, saveCount: reel.saveCount });
      setToast(errorMessage(e, "Could not save this reel. Try again."));
    }
  }

  async function openComments(reel: Reel) {
    setPanel({ reelId: reel.id, kind: "comments" });
    setCommentText("");
    if (comments[reel.id] === undefined) {
      setComments((prev) => ({ ...prev, [reel.id]: "loading" }));
      try {
        const list = await phase3.reelComments(reel.id);
        setComments((prev) => ({ ...prev, [reel.id]: list }));
      } catch (e) {
        setComments((prev) => ({ ...prev, [reel.id]: [] }));
        setToast(errorMessage(e, "Could not load comments."));
      }
    }
  }

  async function submitComment(reel: Reel) {
    const body = commentText.trim();
    if (!body || busy) return;
    setBusy(`comment-${reel.id}`);
    try {
      const created = await phase3.addReelComment(reel.id, body);
      setComments((prev) => {
        const current = prev[reel.id];
        return { ...prev, [reel.id]: Array.isArray(current) ? [...current, created] : [created] };
      });
      patchReel(reel.id, { commentCount: reel.commentCount + 1 });
      setCommentText("");
    } catch (e) {
      setToast(errorMessage(e, "Could not post your comment."));
    } finally {
      setBusy("");
    }
  }

  async function answerQuiz(reel: Reel, choice: number) {
    if (busy || quizResults[reel.id]) return;
    setBusy(`quiz-${reel.id}`);
    try {
      const res = await phase3.answerReelQuiz(reel.id, choice);
      setQuizResults((prev) => ({ ...prev, [reel.id]: { ...res, choice } }));
      patchReel(reel.id, { quizDone: true });
    } catch (e) {
      setToast(errorMessage(e, "Could not check your answer. Try again."));
    } finally {
      setBusy("");
    }
  }

  return (
    <AppShell wide>
      <MobileTopBar />
      <div className="fade-up">
        <header className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[25px] font-extrabold tracking-tight">Learning Reels</h1>
            <p className="mt-1 text-[13.5px] text-muted">
              One concept in under a minute. Swipe or use ↑ ↓ keys, then prove it with the quiz.
            </p>
          </div>
          <button onClick={() => setShowCreate(true)} className={primaryBtn}>
            <Icon name="plus" size={18} /> Create
          </button>
        </header>

        {toast && (
          <p className="mt-3 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
            {toast}
          </p>
        )}

        {reels === null ? (
          <Loading label="Loading reels…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState message={error} onRetry={() => { setError(""); load(); }} />
          </div>
        ) : reels.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              title="No reels yet"
              body="Be the first to teach one concept in under a minute — a short title, a few lines, maybe a code snippet."
              action={
                <button onClick={() => setShowCreate(true)} className={primaryBtn}>
                  <Icon name="video" size={18} /> Create the first reel
                </button>
              }
            />
          </div>
        ) : (
          <div
            ref={scrollerRef}
            className="no-scrollbar mx-auto mt-4 h-[calc(100dvh-268px)] min-h-[440px] w-full max-w-[480px] snap-y snap-mandatory overflow-y-auto rounded-[26px] border border-line shadow-[0_24px_60px_rgba(0,0,0,0.45)] lg:h-[calc(100dvh-196px)]"
            aria-label="Learning reels feed"
          >
            {reels.map((reel, index) => (
              <article
                key={reel.id}
                className="reel-bg relative flex h-full snap-start snap-always flex-col overflow-hidden"
                style={{ background: reelBackground(reel, index) }}
              >
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040b16]/85 via-transparent to-[#040b16]/30" />

                {/* Scrollable content area */}
                <div className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip tone="gold">
                      <Icon name="play" size={12} /> REEL
                    </Chip>
                    {reel.conceptSlug && (
                      <Link href={`/lesson/${reel.conceptSlug}`}>
                        <Chip>{reel.conceptTitle || reel.conceptSlug} →</Chip>
                      </Link>
                    )}
                    {reel.quizDone && <Chip>Quiz done ✓</Chip>}
                  </div>

                  <h2 className="mt-3 pr-14 text-[26px] font-extrabold leading-tight tracking-tight">
                    {reel.title}
                  </h2>
                  {reel.body && (
                    <p className="mt-2.5 whitespace-pre-wrap pr-14 text-[15px] leading-relaxed text-[#e6eefb]">
                      {reel.body}
                    </p>
                  )}

                  {reel.youtubeId && (
                    <div className="mt-4 overflow-hidden rounded-2xl border border-white/20 bg-black/50">
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(reel.youtubeId)}`}
                        title={reel.title}
                        className="aspect-video w-full"
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  )}

                  {reel.code && (
                    <pre className="mt-4 overflow-x-auto rounded-2xl border border-white/15 bg-[#040b16]/80 p-4 text-[13px] leading-relaxed text-[#a7f3ea]">
                      <code>{reel.code}</code>
                    </pre>
                  )}

                  {reel.quiz && (
                    <button
                      onClick={() => setPanel({ reelId: reel.id, kind: "quiz" })}
                      className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-gold/50 bg-gold/15 px-4 py-2.5 text-sm font-extrabold text-gold transition active:scale-95"
                    >
                      <Icon name="bulb" size={18} />
                      {reel.quizDone || quizResults[reel.id] ? "See quiz result" : "Answer the end quiz · earn XP"}
                    </button>
                  )}
                </div>

                {/* Author */}
                <div className="relative flex items-center gap-3 px-5 pb-5 pr-20">
                  <Link href={`/profile/${reel.author.username}`} aria-label={`${reel.author.name}'s profile`}>
                    <Avatar
                      name={reel.author.name}
                      username={reel.author.username}
                      avatarUrl={reel.author.avatarUrl}
                      avatarColor={reel.author.avatarColor}
                      size={42}
                    />
                  </Link>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-extrabold">
                      <Link href={`/profile/${reel.author.username}`} className="hover:text-teal">
                        {reel.author.name}
                      </Link>
                      {reel.author.verified && <VerifiedBadge />}
                      {reel.author.role === "mentor" && <MentorBadge />}
                    </p>
                    <p className="truncate text-[12.5px] font-semibold text-[#c4d6ee]">
                      @{reel.author.username}
                      {reel.author.level !== undefined && ` · Level ${reel.author.level}`}
                      {reel.createdAt && ` · ${timeAgo(reel.createdAt)}`}
                    </p>
                  </div>
                </div>

                {/* Action rail */}
                <div className="absolute bottom-20 right-3 flex flex-col items-center gap-4">
                  <ReactionButton
                    variant="rail"
                    icon="heart"
                    ariaLabel={reel.liked ? "Unlike" : "Like"}
                    count={reel.likeCount}
                    active={reel.liked}
                    activeClass="text-rose"
                    onClick={() => toggleLike(reel)}
                  />
                  <RailButton
                    label="Comments"
                    count={reel.commentCount}
                    onClick={() => openComments(reel)}
                  >
                    <Icon name="message" size={25} />
                  </RailButton>
                  <RailButton
                    label={reel.saved ? "Remove from saved" : "Save reel"}
                    count={reel.saveCount}
                    active={reel.saved}
                    activeClass="text-gold"
                    onClick={() => toggleSave(reel)}
                  >
                    <Icon name="bookmark" size={24} filled={reel.saved} />
                  </RailButton>
                  {reel.conceptSlug && (
                    <Link
                      href={`/lesson/${reel.conceptSlug}`}
                      aria-label="Open the full lesson"
                      className="grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-[#040b16]/55 text-white backdrop-blur transition active:scale-90"
                    >
                      <Icon name="book" size={22} />
                    </Link>
                  )}
                </div>

                {/* Comment / quiz sheet */}
                {panel?.reelId === reel.id && (
                  <div className="sheet-up absolute inset-x-0 bottom-0 z-10 max-h-[74%] overflow-y-auto rounded-t-[24px] border-t border-line-2 bg-[#0a1c36]/97 p-5 backdrop-blur-xl">
                    <div className="mb-3 flex items-center gap-2">
                      <h3 className="flex-1 text-[16px] font-extrabold">
                        {panel.kind === "comments" ? `Comments · ${reel.commentCount}` : "End quiz"}
                      </h3>
                      <button
                        onClick={() => setPanel(null)}
                        aria-label="Close panel"
                        className="grid h-9 w-9 place-items-center rounded-full border border-line bg-card active:scale-95"
                      >
                        <Icon name="x" size={17} />
                      </button>
                    </div>

                    {panel.kind === "comments" ? (
                      <>
                        {comments[reel.id] === "loading" || comments[reel.id] === undefined ? (
                          <p className="text-sm text-muted">Loading comments…</p>
                        ) : (comments[reel.id] as ReelComment[]).length === 0 ? (
                          <p className="text-sm text-muted">No comments yet. Ask a question or cheer them on.</p>
                        ) : (
                          <div className="space-y-3">
                            {(comments[reel.id] as ReelComment[]).map((c) => (
                              <div key={c.id} className="flex gap-2.5">
                                <Avatar
                                  name={c.author.name}
                                  username={c.author.username}
                                  avatarUrl={c.author.avatarUrl}
                                  avatarColor={c.author.avatarColor}
                                  size={32}
                                />
                                <div className="min-w-0 rounded-2xl rounded-tl-md bg-navy/60 px-3.5 py-2.5">
                                  <p className="text-[13px] font-extrabold">
                                    {c.author.name}
                                    {c.author.verified && <VerifiedBadge size={13} />}
                                    <span className="ml-2 font-semibold text-faint">{timeAgo(c.createdAt)}</span>
                                  </p>
                                  <p className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#e6eefb]">
                                    {c.body}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        <form
                          className="mt-4 flex gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void submitComment(reel);
                          }}
                        >
                          <label className="sr-only" htmlFor={`reel-comment-${reel.id}`}>
                            Add a comment
                          </label>
                          <input
                            id={`reel-comment-${reel.id}`}
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Add a helpful comment…"
                            className="min-h-11 min-w-0 flex-1 rounded-full border border-line-2 bg-navy/60 px-4 text-sm text-ink placeholder:text-faint"
                          />
                          <button
                            type="submit"
                            disabled={!commentText.trim() || busy === `comment-${reel.id}`}
                            className="min-h-11 shrink-0 rounded-full bg-gradient-to-br from-teal to-teal-dark px-4 text-sm font-extrabold text-[#03211c] active:scale-95 disabled:opacity-45"
                          >
                            Post
                          </button>
                        </form>
                      </>
                    ) : reel.quiz ? (
                      <QuizPanel
                        reel={reel}
                        result={quizResults[reel.id]}
                        busy={busy === `quiz-${reel.id}`}
                        onAnswer={(choice) => answerQuiz(reel, choice)}
                      />
                    ) : null}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {reels && reels.length > 0 && (
          <p className="mt-3 text-center text-[12.5px] font-semibold text-faint">
            {reels.length} reel{reels.length === 1 ? "" : "s"} · scroll, swipe or press ↓ for the next one
          </p>
        )}
      </div>

      {showCreate && (
        <CreateReelModal
          onClose={() => setShowCreate(false)}
          onCreated={(reel) => {
            setReels((prev) => [reel, ...(prev || [])]);
            setError("");
            setShowCreate(false);
            scrollerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
    </AppShell>
  );
}

function RailButton({
  label,
  count,
  active = false,
  activeClass = "text-teal",
  onClick,
  children,
}: {
  label: string;
  count: number;
  active?: boolean;
  activeClass?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <span className="flex flex-col items-center gap-1">
      <button
        onClick={onClick}
        aria-label={label}
        aria-pressed={active}
        className={`grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-[#040b16]/55 backdrop-blur transition active:scale-90 ${
          active ? activeClass : "text-white"
        }`}
      >
        {children}
      </button>
      <span className="text-[12px] font-extrabold text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
        {count.toLocaleString()}
      </span>
    </span>
  );
}

function QuizPanel({
  reel,
  result,
  busy,
  onAnswer,
}: {
  reel: Reel;
  result?: QuizResult;
  busy: boolean;
  onAnswer: (choice: number) => void;
}) {
  if (!reel.quiz) return null;
  return (
    <div>
      <p className="text-[15.5px] font-extrabold leading-snug">{reel.quiz.question}</p>
      <div className="mt-3.5 space-y-2">
        {reel.quiz.options.map((option, i) => {
          const chosen = result?.choice === i;
          const tone = result
            ? chosen
              ? result.correct
                ? "border-teal bg-teal/15 text-teal"
                : "border-rose bg-rose/15 text-rose"
              : "border-line bg-card text-muted opacity-70"
            : "border-line-2 bg-card hover:border-teal/60";
          return (
            <button
              key={i}
              disabled={busy || Boolean(result)}
              onClick={() => onAnswer(i)}
              className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[14.5px] font-bold transition active:scale-[0.99] disabled:cursor-default ${tone}`}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-current text-[12px] font-extrabold">
                {String.fromCharCode(65 + i)}
              </span>
              {option}
              {chosen && <Icon name={result?.correct ? "check" : "x"} size={18} className="ml-auto shrink-0" />}
            </button>
          );
        })}
      </div>
      {busy && <p className="mt-3 text-sm text-muted">Checking your answer…</p>}
      {result && (
        <div
          className={`mt-4 rounded-2xl border p-4 ${
            result.correct ? "border-teal/45 bg-teal/10" : "border-rose/45 bg-rose/10"
          }`}
          role="status"
        >
          <p className="flex flex-wrap items-center gap-2 font-extrabold">
            {result.correct ? "Correct — concept proven!" : "Not quite — now you know."}
            {result.xpAwarded > 0 && <Chip tone="gold">+{result.xpAwarded} XP</Chip>}
          </p>
          {result.explanation && (
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#e6eefb]">{result.explanation}</p>
          )}
          {reel.conceptSlug && (
            <Link
              href={`/lesson/${reel.conceptSlug}`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-teal"
            >
              Open the full lesson <Icon name="arrowRight" size={16} />
            </Link>
          )}
        </div>
      )}
      {!result && reel.quizDone && (
        <p className="mt-3 text-sm font-semibold text-muted">You already answered this quiz — nice work.</p>
      )}
    </div>
  );
}

function CreateReelModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (reel: Reel) => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [code, setCode] = useState("");
  const [conceptSlug, setConceptSlug] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const reel = await phase3.createReel({
        title: title.trim(),
        body: body.trim(),
        code: code.trim() || undefined,
        conceptSlug: conceptSlug.trim() || undefined,
        youtubeUrl: youtubeUrl.trim() || undefined,
      });
      onCreated(reel);
    } catch (err) {
      setError(errorMessage(err, "Could not publish your reel. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#02060f]/75 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Create a learning reel"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="sheet-up max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[26px] border border-line-2 bg-[#0a1c36] p-5 sm:rounded-[26px] sm:p-6"
      >
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h2 className="text-[20px] font-extrabold tracking-tight">Create a learning reel</h2>
            <p className="mt-1 text-[13px] text-muted">Teach one concept in under a minute.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-card active:scale-95"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-extrabold">Title *</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Flexbox centering in 10 seconds"
              required
              maxLength={120}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-extrabold">Explain it simply</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="The one idea a beginner must remember…"
              rows={4}
              className={`${inputClass} py-3 leading-relaxed`}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-extrabold">Code snippet (optional)</span>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={".center {\n  display: grid;\n  place-items: center;\n}"}
              rows={4}
              spellCheck={false}
              className={`${inputClass} py-3 font-mono text-[13.5px] leading-relaxed`}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-extrabold">Concept slug (optional)</span>
              <input
                value={conceptSlug}
                onChange={(e) => setConceptSlug(e.target.value)}
                placeholder="e.g. css-flexbox"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-extrabold">YouTube link (optional)</span>
              <input
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=…"
                inputMode="url"
                className={inputClass}
              />
            </label>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
            {error}
          </p>
        )}

        <div className="mt-6 flex gap-2.5">
          <button type="button" onClick={onClose} className={`${ghostBtn} flex-1`}>
            Cancel
          </button>
          <button type="submit" disabled={!title.trim() || busy} className={`${primaryBtn} flex-[2]`}>
            <Icon name="video" size={18} /> {busy ? "Publishing…" : "Publish reel"}
          </button>
        </div>
      </form>
    </div>
  );
}
