"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Post } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { ErrorState, Loading, PostCard } from "@/components/ui";

/** Post detail — post titles in the feed link here (review fix). */
export default function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState(false);

  const load = useCallback(() => {
    api
      .post(id)
      .then(setPost)
      .catch((e: unknown) =>
        setError(
          e instanceof ApiError
            ? e.status === 404
              ? "This post could not be found. It may have been removed."
              : e.message
            : "Could not load this post. Please try again.",
        ),
      );
  }, [id]);

  useEffect(load, [load]);

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <Link
          href="/home"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm font-extrabold text-muted transition hover:text-ink active:scale-95"
        >
          <Icon name="back" size={17} /> Back to feed
        </Link>
        <h1 className="sr-only">{post?.title || "Post"}</h1>
        <div className="mt-4">
          {post === null && !error ? (
            <Loading label="Loading post…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setError(""); load(); }} />
          ) : deleted ? (
            <div
              className="rounded-[22px] border border-dashed border-line-2 bg-card/60 p-8 text-center"
              role="status"
            >
              <p className="text-base font-bold">Post deleted</p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
                Your post has been removed.
              </p>
              <Link
                href="/home"
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-2.5 text-sm font-extrabold text-[#03211c] active:scale-95"
              >
                Back to feed <Icon name="arrowRight" size={16} />
              </Link>
            </div>
          ) : post ? (
            <PostCard post={post} currentUsername={user?.username} onDeleted={() => setDeleted(true)} />
          ) : null}
        </div>
        {post && !deleted && (
          <p className="mt-4 text-center text-[13px] font-semibold text-muted">
            Tap the comment button on the post to join the discussion.
          </p>
        )}
      </div>
    </AppShell>
  );
}
