"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Story } from "@/lib/types";
import { Icon } from "./icons";
import { Avatar, MentorBadge, primaryBtn, timeAgo } from "./ui";

export const storyBackgrounds: { key: string; label: string; css: string }[] = [
  { key: "teal", label: "Teal", css: "linear-gradient(150deg,#0d9488,#155e8a)" },
  { key: "navy", label: "Navy", css: "linear-gradient(150deg,#0b1f3a,#155e8a)" },
  { key: "gold", label: "Gold", css: "linear-gradient(150deg,#b45309,#f59e0b)" },
  { key: "rose", label: "Rose", css: "linear-gradient(150deg,#9f1239,#db2777)" },
  { key: "violet", label: "Violet", css: "linear-gradient(150deg,#5b21b6,#2563eb)" },
  { key: "mint", label: "Mint", css: "linear-gradient(150deg,#065f46,#34d399)" },
];

export function storyBgCss(bg: string): string {
  const preset = storyBackgrounds.find((b) => b.key === bg);
  if (preset) return preset.css;
  if (/gradient|#|rgb/.test(bg)) return bg;
  return storyBackgrounds[0].css;
}

const STORY_MS = 4000;

export function StoriesRow() {
  const { user } = useAuth();
  const [stories, setStories] = useState<Story[] | null>(null);
  const [error, setError] = useState("");
  const [composing, setComposing] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const load = useCallback(() => {
    api
      .stories()
      .then((list) => {
        setStories(list);
        setError("");
      })
      .catch((e: unknown) =>
        setError(e instanceof ApiError ? e.message : "Could not load stories."),
      );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // One ring per author: unseen first, then seen (dimmed).
  const authors = useMemo(() => {
    const byAuthor = new Map<string, { story: Story; unseen: boolean; firstIndex: number }>();
    (stories || []).forEach((story, i) => {
      const key = story.author.username || story.id;
      const existing = byAuthor.get(key);
      if (!existing) {
        byAuthor.set(key, { story, unseen: !story.seen, firstIndex: i });
      } else if (!story.seen && existing.unseen === false) {
        existing.unseen = true;
        existing.firstIndex = i;
      }
    });
    return [...byAuthor.values()].sort((a, b) => Number(b.unseen) - Number(a.unseen));
  }, [stories]);

  function markSeenLocal(id: string) {
    setStories((prev) => (prev ? prev.map((s) => (s.id === id ? { ...s, seen: true } : s)) : prev));
  }

  if (!user) return null;

  return (
    <section aria-label="Stories">
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {/* Create story */}
        <button
          onClick={() => setComposing(true)}
          className="flex w-[68px] shrink-0 flex-col items-center gap-1 py-1 active:scale-95"
          aria-label="Add your story"
        >
          <span className="relative">
            <span className="block rounded-full border-[3px] border-navy">
              <Avatar name={user.name} username={user.username} avatarUrl={user.avatarUrl} avatarColor={user.avatarColor} size={48} />
            </span>
            <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-navy bg-teal text-[#03211c]">
              <Icon name="plus" size={13} className="[stroke-width:3]" />
            </span>
          </span>
          <span className="max-w-full truncate text-[11px] font-bold text-muted">Your story</span>
          <span className="text-[10px] font-extrabold text-gold">{user.streak} days</span>
        </button>

        {stories === null && !error &&
          [0, 1, 2, 3].map((i) => (
            <span key={i} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 py-1" aria-hidden="true">
              <span className="h-[54px] w-[54px] animate-pulse rounded-full bg-card-2" />
              <span className="h-2.5 w-10 animate-pulse rounded bg-card-2" />
            </span>
          ))}

        {authors.map(({ story, unseen, firstIndex }) => (
          <button
            key={story.author.username || story.id}
            onClick={() => setViewerIndex(firstIndex)}
            className="flex w-[68px] shrink-0 flex-col items-center gap-1 py-1 active:scale-95"
            aria-label={`View ${story.mine ? "your" : `${story.author.name}'s`} story`}
          >
            <span
              className="rounded-full p-[3px]"
              style={{
                background: unseen
                  ? "conic-gradient(from 210deg,#2dd4bf,#fbbf24,#2dd4bf)"
                  : "rgba(148,190,233,0.25)",
              }}
            >
              <span className={`block rounded-full border-[3px] border-navy ${unseen ? "" : "opacity-55"}`}>
                <Avatar
                  name={story.author.name}
                  username={story.author.username}
                  avatarUrl={story.author.avatarUrl}
                  avatarColor={story.author.avatarColor}
                  size={48}
                />
              </span>
            </span>
            <span className={`max-w-full truncate text-[11px] font-bold ${unseen ? "text-ink" : "text-faint"}`}>
              {story.mine ? "You" : story.author.name.split(" ")[0]}
            </span>
            {story.author.level !== undefined && (
              <span className="text-[10px] font-extrabold text-faint">Level {story.author.level}</span>
            )}
          </button>
        ))}

        {stories !== null && stories.length === 0 && !error && (
          <p className="flex items-center px-2 text-[12.5px] font-semibold leading-snug text-faint">
            No stories yet — share today&apos;s win, it disappears in 24 hours.
          </p>
        )}
      </div>

      {error && (
        <p className="mt-1 flex items-center gap-2 text-[12.5px] font-semibold text-rose" role="alert">
          {error}
          <button onClick={load} className="font-extrabold text-teal underline">
            Retry
          </button>
        </p>
      )}

      {composing && (
        <StoryComposer
          onClose={() => setComposing(false)}
          onPosted={(story) => {
            setStories((prev) => [story, ...(prev || [])]);
            setComposing(false);
          }}
        />
      )}
      {viewerIndex !== null && stories && stories.length > 0 && (
        <StoryViewer
          stories={stories}
          startIndex={Math.min(viewerIndex, stories.length - 1)}
          onClose={() => setViewerIndex(null)}
          onSeen={markSeenLocal}
        />
      )}
    </section>
  );
}

function StoryComposer({
  onClose,
  onPosted,
}: {
  onClose: () => void;
  onPosted: (story: Story) => void;
}) {
  const [text, setText] = useState("");
  const [bg, setBg] = useState(storyBackgrounds[0].key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function post() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      onPosted(await api.createStory({ text: text.trim(), bg }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not post your story. Try again.");
      setBusy(false);
    }
  }

  // Portal to <body>: a transformed ancestor (page fade-in) would otherwise
  // become the containing block for position:fixed and push the dialog
  // off-screen (the invisible story viewer bug).
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Create story">
      <div className="sheet-up w-full max-w-md rounded-t-[24px] border border-line bg-card p-5 sm:rounded-[24px]">
        <div className="flex items-center gap-3">
          <h2 className="text-[17px] font-extrabold">Share a story</h2>
          <button onClick={onClose} aria-label="Close" className="ml-auto grid h-10 w-10 place-items-center rounded-full border border-line active:scale-95">
            <Icon name="x" size={18} />
          </button>
        </div>
        <p className="mt-1 text-[12.5px] text-muted">A small win, a question, today&apos;s focus — gone in 24 hours.</p>

        <div
          className="mt-4 grid min-h-[150px] place-items-center rounded-[20px] p-6 text-center"
          style={{ background: storyBgCss(bg) }}
        >
          <p className="whitespace-pre-wrap text-[19px] font-extrabold leading-snug text-white">
            {text.trim() || "Your story preview"}
          </p>
        </div>

        <label className="sr-only" htmlFor="story-text">Story text</label>
        <textarea
          id="story-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={180}
          rows={2}
          autoFocus
          placeholder="Today I finally understood…"
          className="mt-4 w-full resize-none rounded-2xl border border-line-2 bg-navy/60 px-4 py-3 text-[15px] text-ink placeholder:text-faint"
        />
        <p className="mt-1 text-right text-xs text-faint">{text.length}/180</p>

        <p className="mt-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-faint">Background</p>
        <div className="mt-2 flex gap-2.5" role="radiogroup" aria-label="Story background colour">
          {storyBackgrounds.map((b) => (
            <button
              key={b.key}
              role="radio"
              aria-checked={bg === b.key}
              aria-label={b.label}
              onClick={() => setBg(b.key)}
              className={`h-11 w-11 rounded-full transition active:scale-90 ${
                bg === b.key ? "ring-[3px] ring-teal ring-offset-2 ring-offset-card" : "ring-1 ring-line-2"
              }`}
              style={{ background: b.css }}
            />
          ))}
        </div>

        {error && (
          <p className="mt-3 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
            {error}
          </p>
        )}
        <button onClick={post} disabled={!text.trim() || busy} className={`${primaryBtn} mt-4 min-h-12 w-full text-[15px]`}>
          {busy ? "Posting…" : "Post story"}
        </button>
      </div>
    </div>,
    document.body,
  );
}

function StoryViewer({
  stories,
  startIndex,
  onClose,
  onSeen,
}: {
  stories: Story[];
  startIndex: number;
  onClose: () => void;
  onSeen: (id: string) => void;
}) {
  const [index, setIndex] = useState(startIndex);
  const [progress, setProgress] = useState(0);
  const [reducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const seenSent = useRef(new Set<string>());
  const [seenIndex, setSeenIndex] = useState(startIndex);
  if (seenIndex !== index) {
    setSeenIndex(index);
    setProgress(0);
  }
  const story = stories[index];

  const go = useCallback(
    (next: number) => {
      if (next < 0) return;
      if (next >= stories.length) {
        onClose();
        return;
      }
      setIndex(next);
    },
    [stories.length, onClose],
  );

  // Mark seen + auto-advance every ~4s (paused for reduced-motion users:
  // they tap through manually instead).
  useEffect(() => {
    if (!story) return;
    if (!story.seen && !seenSent.current.has(story.id)) {
      seenSent.current.add(story.id);
      onSeen(story.id);
      api.markStorySeen(story.id).catch(() => undefined);
    }
    if (reducedMotion) return;
    const started = Date.now();
    const tick = window.setInterval(() => {
      const pct = ((Date.now() - started) / STORY_MS) * 100;
      if (pct >= 100) {
        window.clearInterval(tick);
        go(index + 1);
      } else {
        setProgress(pct);
      }
    }, 50);
    return () => window.clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, onClose]);

  if (!story) return null;
  const authorStories = stories.filter(
    (s) => (s.author.username || s.id) === (story.author.username || story.id),
  );
  const authorPos = authorStories.findIndex((s) => s.id === story.id);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`${story.author.name}'s story`}>
      <div
        className="pop-in relative flex h-full w-full max-w-md flex-col overflow-hidden sm:h-[86dvh] sm:rounded-[26px]"
        style={{ background: storyBgCss(story.bg) }}
      >
        {/* Progress bars */}
        <div className="flex gap-1.5 px-4 pt-4" aria-hidden="true">
          {authorStories.map((s, i) => (
            <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <span
                className="block h-full rounded-full bg-white"
                style={{ width: `${i < authorPos || reducedMotion ? 100 : i === authorPos ? progress : 0}%` }}
              />
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2.5 px-4 pt-3.5">
          <Avatar name={story.author.name} username={story.author.username} avatarUrl={story.author.avatarUrl} avatarColor={story.author.avatarColor} size={38} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[14.5px] font-extrabold text-white">
              {story.mine ? "You" : story.author.name}
              {story.author.role === "mentor" && <MentorBadge />}
            </p>
            <p className="text-[12px] font-bold text-white/75">
              {story.author.level !== undefined ? `Level ${story.author.level} · ` : ""}
              {timeAgo(story.createdAt)} ago
            </p>
          </div>
          <button onClick={onClose} autoFocus aria-label="Close stories" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/25 text-white active:scale-95">
            <Icon name="x" size={19} />
          </button>
        </div>

        <div className="grid flex-1 place-items-center px-8 py-10">
          <p className="whitespace-pre-wrap text-center text-[24px] font-extrabold leading-snug text-white">
            {story.text}
          </p>
        </div>

        {/* Tap zones */}
        <button
          aria-label="Previous story"
          onClick={() => go(index - 1)}
          className="absolute bottom-0 left-0 top-24 w-1/3"
        />
        <button
          aria-label="Next story"
          onClick={() => go(index + 1)}
          className="absolute bottom-0 right-0 top-24 w-2/3"
        />
        <p className="relative pb-5 text-center text-[11.5px] font-bold text-white/70">
          Tap right for next · left for previous
        </p>
      </div>
    </div>,
    document.body,
  );
}
