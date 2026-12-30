"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Post } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { MissionCard } from "@/components/mission-card";
import { StoriesRow } from "@/components/stories";
import { EmptyState, ErrorState, Loading, PostCard, SectionLabel } from "@/components/ui";

type FeedFilter = "foryou" | "following" | "projects";

export default function HomePage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FeedFilter>("foryou");

  const load = useCallback(() => {
    api
      .feed()
      .then((list) => {
        setPosts(list);
        setError("");
      })
      .catch((e: unknown) => {
        setPosts([]);
        setError(
          e instanceof ApiError ? e.message : "Could not load your feed. Please try again.",
        );
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visiblePosts = useMemo(() => {
    if (!posts) return [];
    if (filter === "projects") return posts.filter((p) => p.type === "project");
    if (filter === "following")
      return posts.filter((p) => p.author.isFollowing || p.author.username === user?.username);
    return posts;
  }, [posts, filter, user?.username]);


  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <StoriesRow />
        <MissionCard />

        <SectionLabel className="mt-6">Your feed</SectionLabel>
        {/* Feed filter */}
        <div className="mt-2.5 flex gap-2" role="tablist" aria-label="Feed filter">
          {(
            [
              ["foryou", "For you"],
              ["following", "Following"],
              ["projects", "Projects"],
            ] as [FeedFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={`min-h-10 rounded-full border px-4 py-2 text-[13.5px] font-bold transition active:scale-95 ${
                filter === key
                  ? "border-ink bg-ink text-navy-2"
                  : "border-line bg-card text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-3.5">
          {posts === null ? (
            <Loading label="Loading your feed…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setError(""); setPosts(null); load(); }} />
          ) : visiblePosts.length === 0 ? (
            <EmptyState
              title={
                filter === "following"
                  ? "No posts from people you follow yet"
                  : filter === "projects"
                    ? "No project proof here yet"
                    : "Your feed is quiet for now"
              }
              body={
                filter === "following"
                  ? "Follow learners in Explore and their proof will show up here."
                  : "Be the first to share — post a project, a milestone or a question."
              }
              action={
                <Link
                  href={filter === "following" ? "/explore" : "/create"}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 text-sm font-extrabold text-[#03211c] active:scale-95"
                >
                  {filter === "following" ? "Find learners to follow" : "Share your proof"}
                  <Icon name="arrowRight" size={16} />
                </Link>
              }
            />
          ) : (
            visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUsername={user?.username}
                onDeleted={(id) => setPosts((prev) => (prev ? prev.filter((p) => p.id !== id) : prev))}
              />
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
