"use client";

import { useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { config } from "@/lib/config";
import type { Comment, Post } from "@/lib/types";
import { Icon, VerifiedBadge } from "./icons";
import { ConfirmDialog } from "./confirm-dialog";
import { ReactionButton } from "./reaction-button";

export function Logo({ size = 38, withWordmark = false }: { size?: number; withWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={config.logo} alt={`${config.name} logo`} width={size} height={size} className="rounded-[22%]" />
      {withWordmark && (
        <span className="leading-none">
          <span className="block text-[21px] font-extrabold tracking-tight">{config.name}</span>
          <span className="mt-1 block text-[8.5px] font-extrabold tracking-[0.3em] text-teal">
            {config.tagline}
          </span>
        </span>
      )}
    </span>
  );
}

const avatarGradients = [
  "linear-gradient(135deg,#0d9488,#38bdf8)",
  "linear-gradient(135deg,#7c3aed,#db2777)",
  "linear-gradient(135deg,#f59e0b,#ef4444)",
  "linear-gradient(135deg,#2563eb,#7c3aed)",
  "linear-gradient(135deg,#059669,#84cc16)",
  "linear-gradient(135deg,#db2777,#f59e0b)",
];

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";
}

export function Avatar({
  name,
  username,
  avatarUrl,
  avatarColor,
  size = 44,
}: {
  name: string;
  username?: string;
  avatarUrl?: string;
  avatarColor?: string;
  size?: number;
}) {
  const seed = [...(username || name)].reduce((a, c) => a + c.charCodeAt(0), 0);
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        width={size}
        height={size}
        className="shrink-0 rounded-full border-2 border-white/20 object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full border-2 border-white/20 font-extrabold text-white"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.36)),
        background: avatarColor || avatarGradients[seed % avatarGradients.length],
      }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function Chip({
  children,
  tone = "teal",
}: {
  children: React.ReactNode;
  tone?: "teal" | "gold" | "grey";
}) {
  const tones = {
    teal: "bg-teal/15 text-teal",
    gold: "bg-gold/15 text-gold",
    grey: "bg-[rgba(148,190,233,0.12)] text-muted",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function SectionLabel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`text-[11px] font-extrabold uppercase tracking-[0.18em] text-faint ${className}`}>
      {children}
    </p>
  );
}

export function PageHeader({
  title,
  subtitle,
  backHref,
  action,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex items-start gap-3">
      {backHref && (
        <Link
          href={backHref}
          aria-label="Back"
          className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-card active:scale-95"
        >
          <Icon name="back" size={20} />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-[25px] font-extrabold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function MentorBadge() {
  return (
    <span
      className="ml-1.5 inline-flex shrink-0 items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 align-middle text-[10.5px] font-extrabold uppercase tracking-wide text-gold"
      title="Kovimera mentor"
    >
      <Icon name="graduation" size={12} /> Mentor
    </span>
  );
}

export const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-2.5 text-sm font-extrabold text-[#03211c] transition active:scale-95 disabled:opacity-50";
export const ghostBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line-2 bg-card px-4 py-2.5 text-sm font-extrabold text-muted transition hover:text-ink active:scale-95 disabled:opacity-50";
export const inputClass =
  "min-h-12 w-full rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink placeholder:text-faint";

export function ProgressBar({ percent, gold = false }: { percent: number; gold?: boolean }) {
  const pct = Math.max(0, Math.min(100, percent));
  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-[rgba(148,190,233,0.16)]"
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ${
          gold
            ? "bg-gradient-to-r from-gold-dark to-gold"
            : "bg-gradient-to-r from-teal-dark to-teal"
        }`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="space-y-3 py-4" role="status" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-pulse rounded-2xl border border-line bg-card p-5">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-card-2" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/3 rounded bg-card-2" />
              <div className="h-3 w-1/2 rounded bg-card-2" />
            </div>
          </div>
          <div className="mt-4 h-3 w-full rounded bg-card-2" />
          <div className="mt-2 h-3 w-4/5 rounded bg-card-2" />
        </div>
      ))}
      <p className="pt-1 text-center text-sm text-muted">{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-rose/40 bg-rose/10 p-6 text-center" role="alert">
      <p className="text-base font-bold">Something needs attention</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-2.5 text-sm font-extrabold text-[#03211c] active:scale-95"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line-2 bg-card/60 p-8 text-center">
      <p className="text-base font-bold">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function timeAgo(iso?: string): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const mins = Math.max(1, Math.round((Date.now() - then) / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

/** "5m ago" for recent items; a plain date ("Jan 2026") for old ones — never "Jan 2026 ago". */
export function agoLabel(iso?: string): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const label = timeAgo(iso);
  return Date.now() - then < 30 * 86400000 ? `${label} ago` : label;
}

export function FollowButton({
  username,
  initialFollowing,
  className = "",
}: {
  username: string;
  initialFollowing?: boolean;
  className?: string;
}) {
  const [following, setFollowing] = useState(Boolean(initialFollowing));
  const [busy, setBusy] = useState(false);
  // Sync when fresh server state arrives for this user (adjust during render).
  const [seenInitial, setSeenInitial] = useState(initialFollowing);
  if (seenInitial !== initialFollowing) {
    setSeenInitial(initialFollowing);
    setFollowing(Boolean(initialFollowing));
  }
  const [error, setError] = useState("");

  async function toggle() {
    if (busy || !username) return;
    setBusy(true);
    setError("");
    const next = !following;
    setFollowing(next);
    try {
      const result = await api.follow(username);
      if (result.following !== undefined) setFollowing(result.following);
    } catch (e) {
      setFollowing(!next);
      setError(e instanceof ApiError ? e.message : "Could not update follow. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button
        onClick={toggle}
        disabled={busy}
        aria-pressed={following}
        className={`rounded-full px-3.5 py-1.5 text-[13px] font-extrabold transition active:scale-95 disabled:opacity-60 ${
          following
            ? "border border-line-2 bg-transparent text-muted"
            : "border border-teal/40 bg-teal/15 text-teal"
        } ${className}`}
      >
        {following ? "Following" : "Follow"}
      </button>
      {error && <span className="mt-1 max-w-[180px] text-right text-[11px] text-rose">{error}</span>}
    </span>
  );
}

const typeLabels: Record<Post["type"], string> = {
  project: "Project proof",
  progress: "Progress",
  question: "Question",
};

export function PostCard({
  post,
  currentUsername,
  onDeleted,
}: {
  post: Post;
  currentUsername?: string;
  onDeleted?: (postId: string) => void;
}) {
  const [helpful, setHelpful] = useState(post.helpful);
  const [inspiring, setInspiring] = useState(post.inspiring);
  const [mine, setMine] = useState<string[]>(post.myReactions);
  const [saved, setSaved] = useState(post.saved);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentText, setCommentText] = useState("");
  const [commentCount, setCommentCount] = useState(post.commentsCount);
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState(false);
  const [confirmDeletePost, setConfirmDeletePost] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);
  const [deletePostError, setDeletePostError] = useState("");
  const [commentToDelete, setCommentToDelete] = useState<Comment | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);
  const [deleteCommentError, setDeleteCommentError] = useState("");
  const isMine = Boolean(currentUsername && post.author.username === currentUsername);

  async function react(type: "helpful" | "inspiring") {
    const on = mine.includes(type);
    setMine(on ? mine.filter((t) => t !== type) : [...mine, type]);
    if (type === "helpful") setHelpful(helpful + (on ? -1 : 1));
    else setInspiring(inspiring + (on ? -1 : 1));
    try {
      await api.react(post.id, type);
    } catch (e) {
      setMine(mine);
      if (type === "helpful") setHelpful(helpful);
      else setInspiring(inspiring);
      setError(e instanceof ApiError ? e.message : "Reaction failed. Try again.");
    }
  }

  async function toggleSave() {
    const next = !saved;
    setSaved(next);
    try {
      await api.savePost(post.id);
    } catch (e) {
      setSaved(!next);
      setError(e instanceof ApiError ? e.message : "Could not save. Try again.");
    }
  }

  async function toggleComments() {
    const next = !showComments;
    setShowComments(next);
    if (next && comments === null) {
      try {
        setComments(await api.comments(post.id));
      } catch (e) {
        setComments([]);
        setError(e instanceof ApiError ? e.message : "Could not load comments.");
      }
    }
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    const body = commentText.trim();
    if (!body) return;
    try {
      const created = await api.addComment(post.id, body);
      setComments([...(comments || []), created]);
      setCommentCount(commentCount + 1);
      setCommentText("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not post your comment.");
    }
  }

  async function deletePost() {
    if (deletingPost) return;
    setDeletingPost(true);
    setDeletePostError("");
    try {
      await api.deletePost(post.id);
      setConfirmDeletePost(false);
      if (onDeleted) onDeleted(post.id);
      else setDeleted(true);
    } catch (e) {
      setDeletePostError(e instanceof ApiError ? e.message : "Could not delete this post. Try again.");
    } finally {
      setDeletingPost(false);
    }
  }

  async function deleteComment() {
    if (!commentToDelete || deletingComment) return;
    setDeletingComment(true);
    setDeleteCommentError("");
    try {
      const result = await api.deleteComment(post.id, commentToDelete.id);
      setComments((prev) => (prev ? prev.filter((c) => c.id !== commentToDelete.id) : prev));
      setCommentCount((prev) =>
        result.commentCount !== undefined ? result.commentCount : Math.max(0, prev - 1),
      );
      setCommentToDelete(null);
    } catch (e) {
      setDeleteCommentError(
        e instanceof ApiError ? e.message : "Could not delete this comment. Try again.",
      );
    } finally {
      setDeletingComment(false);
    }
  }

  if (deleted) {
    return (
      <article
        className="rounded-[22px] border border-dashed border-line-2 bg-card/60 p-5 text-center text-sm font-semibold text-muted"
        role="status"
      >
        This post was deleted.
      </article>
    );
  }

  return (
    <article className="rounded-[22px] border border-line bg-card p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <Link href={`/profile/${post.author.username}`} aria-label={`${post.author.name}'s profile`}>
          <Avatar name={post.author.name} username={post.author.username} avatarUrl={post.author.avatarUrl} avatarColor={post.author.avatarColor} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-extrabold">
            <Link href={`/profile/${post.author.username}`} className="hover:text-teal">
              {post.author.name}
            </Link>
            {post.author.verified && <VerifiedBadge />}
            {post.author.role === "mentor" && <MentorBadge />}
          </p>
          <p className="truncate text-[12.5px] text-faint">
            {post.author.level !== undefined && `Level ${post.author.level} · `}
            {typeLabels[post.type]}
            {post.createdAt && ` · ${timeAgo(post.createdAt)}`}
          </p>
        </div>
        {!isMine && post.author.username && (
          <FollowButton username={post.author.username} initialFollowing={post.author.isFollowing} />
        )}
        {isMine && (
          <button
            type="button"
            onClick={() => {
              setDeletePostError("");
              setConfirmDeletePost(true);
            }}
            aria-label="Delete your post"
            title="Delete your post"
            className="grid min-h-10 min-w-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-rose/10 hover:text-rose focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-95"
          >
            <Icon name="trash" size={18} />
          </button>
        )}
      </div>

      {post.title && (
        <h3 className="mt-3 text-[16px] font-extrabold leading-snug">
          <Link href={`/post/${post.id}`} className="hover:text-teal focus-visible:text-teal">
            {post.title}
          </Link>
        </h3>
      )}
      <p className="mt-2 whitespace-pre-wrap text-[14.5px] leading-relaxed text-[#e6eefb]">{post.body}</p>

      {post.link && (
        <a
          href={post.link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 break-all rounded-xl border border-teal/35 bg-teal/10 px-3 py-2 text-[13px] font-bold text-teal hover:bg-teal/20"
        >
          <Icon name="external" size={15} /> {post.link.replace(/^https?:\/\//, "")}
        </a>
      )}

      {(post.tags.length > 0 || post.group) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {post.group && (
            <Link
              href={`/groups/${post.group.slug}`}
              className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-[11.5px] font-bold text-gold transition active:scale-95"
            >
              <Icon name="users" size={13} />
              {post.group.emoji ? `${post.group.emoji} ` : ""}
              {post.group.name}
            </Link>
          )}
          {post.tags.map((t) => (
            <Chip key={t}>{t}</Chip>
          ))}
          <Chip tone="grey">{typeLabels[post.type]}</Chip>
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center gap-1 border-t border-line pt-2.5">
        <ReactionButton
          icon="bulb"
          label="Helpful"
          count={helpful}
          active={mine.includes("helpful")}
          activeClass="bg-teal/15 text-teal"
          onClick={() => react("helpful")}
        />
        <ReactionButton
          icon="spark"
          label="Inspiring"
          count={inspiring}
          active={mine.includes("inspiring")}
          activeClass="bg-gold/15 text-gold"
          onClick={() => react("inspiring")}
        />
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={toggleComments}
            aria-expanded={showComments}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-bold text-muted transition hover:text-ink active:scale-95"
          >
            <Icon name="message" size={18} /> {commentCount}
          </button>
          <button
            onClick={toggleSave}
            aria-pressed={saved}
            aria-label={saved ? "Remove from saved" : "Save post"}
            className={`grid min-h-10 min-w-10 place-items-center rounded-full transition active:scale-95 ${
              saved ? "text-gold" : "text-muted hover:text-ink"
            }`}
          >
            <Icon name="bookmark" size={18} filled={saved} />
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-2 rounded-xl bg-rose/10 px-3 py-2 text-[12.5px] font-semibold text-rose" role="alert">
          {error}
        </p>
      )}

      {showComments && (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          {comments === null ? (
            <p className="text-sm text-muted">Loading comments…</p>
          ) : comments.length === 0 ? (
            <p className="text-sm text-muted">No comments yet. Be the first to cheer them on.</p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex gap-2.5">
                <Avatar name={c.author.name} username={c.author.username} avatarUrl={c.author.avatarUrl} avatarColor={c.author.avatarColor} size={32} />
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-navy/60 px-3.5 py-2.5">
                  <p className="flex items-center gap-1 text-[13px] font-extrabold">
                    <span className="min-w-0 truncate">
                      {c.author.name}
                      {c.author.verified && <VerifiedBadge size={13} />}
                      <span className="ml-2 font-semibold text-faint">{timeAgo(c.createdAt)}</span>
                    </span>
                    {currentUsername && c.author.username === currentUsername && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteCommentError("");
                          setCommentToDelete(c);
                        }}
                        aria-label="Delete your comment"
                        title="Delete your comment"
                        className="ml-auto grid min-h-8 min-w-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-rose/10 hover:text-rose focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-95"
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    )}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#e6eefb]">{c.body}</p>
                </div>
              </div>
            ))
          )}
          <form onSubmit={submitComment} className="flex gap-2">
            <label className="sr-only" htmlFor={`comment-${post.id}`}>
              Add a comment
            </label>
            <input
              id={`comment-${post.id}`}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add a helpful comment…"
              className="min-h-11 flex-1 rounded-full border border-line-2 bg-navy/60 px-4 text-sm text-ink placeholder:text-faint"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="min-h-11 rounded-full bg-gradient-to-br from-teal to-teal-dark px-4 text-sm font-extrabold text-[#03211c] active:scale-95 disabled:opacity-45"
            >
              Post
            </button>
          </form>
        </div>
      )}
      {confirmDeletePost && (
        <ConfirmDialog
          title="Delete this post?"
          body="Your post and its comments will be removed for everyone. This cannot be undone."
          confirmLabel="Delete post"
          busy={deletingPost}
          error={deletePostError}
          onConfirm={deletePost}
          onCancel={() => {
            if (!deletingPost) setConfirmDeletePost(false);
          }}
        />
      )}
      {commentToDelete && (
        <ConfirmDialog
          title="Delete this comment?"
          body="Your comment will be removed for everyone. This cannot be undone."
          confirmLabel="Delete comment"
          busy={deletingComment}
          error={deleteCommentError}
          onConfirm={deleteComment}
          onCancel={() => {
            if (!deletingComment) setCommentToDelete(null);
          }}
        />
      )}
    </article>
  );
}
