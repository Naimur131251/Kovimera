"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { HomeData, LearnData, Post } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { Avatar, EmptyState, ErrorState, Loading, PostCard, ProgressBar } from "@/components/ui";

type FeedFilter = "foryou" | "following" | "projects";

export default function HomePage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [home, setHome] = useState<HomeData | null>(null);
  const [learn, setLearn] = useState<LearnData | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FeedFilter>("foryou");

  const load = useCallback(() => {
    Promise.allSettled([api.feedBundle(), api.learn()]).then(
      ([feedResult, learnResult]) => {
        if (feedResult.status === "fulfilled") {
          setPosts(feedResult.value.posts);
          setHome(feedResult.value.home);
        } else {
          setPosts([]);
          setError(
            feedResult.reason instanceof ApiError
              ? feedResult.reason.message
              : "Could not load your feed. Please try again.",
          );
        }
        if (learnResult.status === "fulfilled") setLearn(learnResult.value);
      },
    );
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

  const stories = useMemo(() => {
    if (home?.stories.length) return home.stories;
    const seen = new Map<string, Post["author"]>();
    (posts || []).forEach((p) => {
      if (!seen.has(p.author.username)) seen.set(p.author.username, p.author);
    });
    return [...seen.values()].slice(0, 5).map((author) => ({ user: author, streak: 0 }));
  }, [home, posts]);

  const mission = home?.mission;
  const continueConcept = learn?.continueConcept;

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        {/* Streak stories */}
        {user && (
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Daily streaks">
            <Link
              href={`/profile/${user.username}`}
              className="flex w-[68px] shrink-0 flex-col items-center gap-1 py-1"
            >
              <span className="rounded-full bg-[rgba(148,190,233,0.3)] p-[3px]">
                <span className="block rounded-full border-[3px] border-navy">
                  <Avatar name={user.name} username={user.username} avatarUrl={user.avatarUrl} avatarColor={user.avatarColor} size={48} />
                </span>
              </span>
              <span className="max-w-full truncate text-[11px] font-bold text-muted">You</span>
              <span className="text-[10px] font-extrabold text-gold">{user.streak} days</span>
            </Link>
            {stories
              .filter((s) => s.user.username !== user.username)
              .map((story) => (
                <Link
                  key={story.user.username || story.user.name}
                  href={`/profile/${story.user.username}`}
                  className="flex w-[68px] shrink-0 flex-col items-center gap-1 py-1"
                >
                  <span
                    className="rounded-full p-[3px]"
                    style={{ background: "conic-gradient(from 210deg,#2dd4bf,#fbbf24,#2dd4bf)" }}
                  >
                    <span className="block rounded-full border-[3px] border-navy">
                      <Avatar
                        name={story.user.name}
                        username={story.user.username}
                        avatarUrl={story.user.avatarUrl}
                        avatarColor={story.user.avatarColor}
                        size={48}
                      />
                    </span>
                  </span>
                  <span className="max-w-full truncate text-[11px] font-bold text-muted">
                    {story.user.name.split(" ")[0]}
                  </span>
                  {story.streak > 0 && (
                    <span className="text-[10px] font-extrabold text-gold">{story.streak} days</span>
                  )}
                </Link>
              ))}
          </div>
        )}

        {/* Daily mission */}
        {(mission || continueConcept) && (
          <section
            className="relative mt-3 overflow-hidden rounded-[22px] border border-gold/45 p-5"
            style={{ background: "linear-gradient(135deg,#3a2a05,#1c2a12 55%,#0e2242)" }}
            aria-label="Daily mission"
          >
            <div
              className="pointer-events-none absolute -right-9 -top-9 h-32 w-32 rounded-full"
              style={{ background: "radial-gradient(circle, rgba(251,191,36,0.35), transparent 68%)" }}
            />
            <p className="relative flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.18em] text-gold">
              <Icon name="target" size={16} /> DAILY MISSION
            </p>
            <h2 className="relative mt-2 text-[19px] font-extrabold leading-snug">
              {mission?.title || `Finish “${continueConcept!.title}”`}
            </h2>
            <p className="relative mt-1 text-[13.5px] leading-relaxed text-[#d8e4f5]">
              {mission?.body ||
                "One lesson plus a quick quiz. Prove it, earn XP, and keep your streak alive."}
            </p>
            <div className="relative mt-4 flex items-center gap-3">
              <div className="flex-1">
                <ProgressBar
                  percent={mission ? (mission.done / mission.total) * 100 : 0}
                  gold
                />
              </div>
              <span className="whitespace-nowrap text-[12.5px] font-extrabold text-gold">
                {mission
                  ? `${mission.done} of ${mission.total} · +${mission.xp} XP`
                  : `+${continueConcept!.xp ?? 40} XP`}
              </span>
            </div>
            <Link
              href={`/lesson/${mission?.lessonSlug || continueConcept?.slug || ""}`}
              className="relative mt-4 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#fcd34d] to-gold-dark px-5 py-3 font-extrabold text-[#2b1a00] transition active:scale-[0.98]"
            >
              Continue mission <Icon name="arrowRight" size={18} />
            </Link>
          </section>
        )}

        {/* Feed filter */}
        <div className="mt-5 flex gap-2" role="tablist" aria-label="Feed filter">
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
              <PostCard key={post.id} post={post} currentUsername={user?.username} />
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
