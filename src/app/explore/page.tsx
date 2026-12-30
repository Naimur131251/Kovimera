"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Challenge, Comparison, ExploreData, ExploreItem } from "@/lib/types";
import { Icon, VerifiedBadge } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { Avatar, Chip, EmptyState, ErrorState, FollowButton, Loading, MentorBadge, SectionLabel } from "@/components/ui";
import { ComparisonCard } from "@/components/compare-card";
import { MoreLinks } from "@/components/more-links";

const phase3Entries = [
  { href: "/tech", label: "Tech Tracks", hint: "HTML topic by topic — watch, exam, cheat sheet", icon: "code" as const, gradient: "linear-gradient(140deg,#b45309,#db2777)" },
  { href: "/reels", label: "Learning Reels", hint: "One concept in under a minute", icon: "video" as const, gradient: "linear-gradient(140deg,#0d9488,#38bdf8)" },
  { href: "/live", label: "Live Sessions", hint: "Learn together in real time", icon: "radio" as const, gradient: "linear-gradient(140deg,#be123c,#f59e0b)" },
  { href: "/mentor", label: "AI Mentor", hint: "Hints first, answers last", icon: "bot" as const, gradient: "linear-gradient(140deg,#155e8a,#2dd4bf)" },
  { href: "/interview", label: "Interview Practice", hint: "Mock questions, model answers", icon: "briefcase" as const, gradient: "linear-gradient(140deg,#1d4ed8,#7c3aed)" },
  { href: "/assessments", label: "Assessments", hint: "Prove a skill, earn a certificate", icon: "award" as const, gradient: "linear-gradient(140deg,#b45309,#fbbf24)" },
  { href: "/talent", label: "Talent", hint: "Verified learners, ready to hire", icon: "search" as const, gradient: "linear-gradient(140deg,#065f46,#155e8a)" },
  { href: "/leaderboard", label: "Leaderboard", hint: "Top learners by XP this week", icon: "trophy" as const, gradient: "linear-gradient(140deg,#b45309,#fbbf24)" },
];

const topics = [
  { key: "all", label: "All" },
  { key: "Foundations", label: "Foundations" },
  { key: "HTML", label: "HTML" },
  { key: "CSS", label: "CSS" },
  { key: "JavaScript", label: "JavaScript" },
  { key: "React", label: "React" },
  { key: "Backend", label: "Backend" },
  { key: "Database", label: "Data" },
  { key: "Tools", label: "Tools" },
];

const artByTopic: Record<string, { gradient: string; glyph: string }> = {
  foundations: { gradient: "linear-gradient(140deg,#155e8a,#0d9488)", glyph: "◎" },
  html: { gradient: "linear-gradient(140deg,#b45309,#db2777)", glyph: "</>" },
  css: { gradient: "linear-gradient(140deg,#1d4ed8,#7c3aed)", glyph: "Aa" },
  javascript: { gradient: "linear-gradient(140deg,#92400e,#b45309)", glyph: "{ }" },
  react: { gradient: "linear-gradient(140deg,#155e8a,#38bdf8)", glyph: "⚛" },
  backend: { gradient: "linear-gradient(140deg,#065f46,#155e8a)", glyph: "▦" },
  database: { gradient: "linear-gradient(140deg,#5b21b6,#db2777)", glyph: "⛁" },
  tools: { gradient: "linear-gradient(140deg,#334155,#0d9488)", glyph: "⚒" },
  typescript: { gradient: "linear-gradient(140deg,#1e40af,#155e8a)", glyph: "TS" },
};

export default function ExplorePage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("all");
  const [data, setData] = useState<ExploreData | null>(null);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinError, setJoinError] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async (q: string, t: string) => {
    const id = ++requestId.current;
    setError("");
    try {
      const result = await api.explore(q.trim(), t);
      if (requestId.current !== id) return;
      setData(result);
      const fromExplore = result.challenge;
      if (fromExplore) setChallenge((prev) => prev || fromExplore);
    } catch (e) {
      if (requestId.current !== id) return;
      setData({ items: [], learners: [], challenge: null });
      setError(e instanceof ApiError ? e.message : "Could not load Explore. Please try again.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(query, topic), query ? 350 : 0);
    return () => window.clearTimeout(timer);
  }, [query, topic, load]);

  useEffect(() => {
    api.challenge().then((c) => { if (c) setChallenge(c); }).catch(() => undefined);
    api.comparisons().then((list) => setComparisons(list.slice(0, 4))).catch(() => undefined);
  }, []);

  async function joinChallenge() {
    if (!challenge || joinBusy) return;
    setJoinError("");
    setJoinBusy(true);
    const previous = challenge;
    setChallenge({ ...challenge, joined: true, participants: (challenge.participants || 0) + 1 });
    try {
      const res = await api.joinChallenge();
      setChallenge((prev) =>
        prev
          ? { ...prev, joined: res.joined, participants: res.participants ?? prev.participants }
          : prev,
      );
    } catch (e) {
      setChallenge(previous);
      setJoinError(e instanceof ApiError ? e.message : "Could not join the challenge. Try again.");
    } finally {
      setJoinBusy(false);
    }
  }

  return (
    <AppShell wide>
      <MobileTopBar />
      <div className="fade-up">
        <header>
          <h1 className="text-[25px] font-extrabold tracking-tight">Explore</h1>
          <p className="mt-1 text-[13.5px] text-muted">Projects, concepts and people to learn from.</p>
        </header>

        <label className="mt-4 flex items-center gap-2.5 rounded-2xl border border-line-2 bg-card py-1 pl-4 pr-2 text-faint focus-within:border-teal/60">
          <Icon name="search" size={20} />
          <span className="sr-only">Search concepts, projects and people</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search concepts, projects, people…"
            className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="grid h-9 w-9 place-items-center rounded-full text-muted active:scale-95"
            >
              <Icon name="x" size={17} />
            </button>
          )}
        </label>

        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" aria-label="Topic filter">
          {topics.map((t) => (
            <button
              key={t.key}
              onClick={() => setTopic(t.key)}
              aria-pressed={topic === t.key}
              className={`min-h-10 shrink-0 rounded-full border px-4 py-2 text-[13.5px] font-bold transition active:scale-95 ${
                topic === t.key
                  ? "border-teal bg-teal text-[#03211c]"
                  : "border-line bg-card text-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {!query && topic === "all" && (
          <section className="mt-5" aria-label="New ways to learn and prove">
            <SectionLabel>Learn · Prove · Rise</SectionLabel>
            <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {phase3Entries.map((entry) => (
                <Link
                  key={entry.href}
                  href={entry.href}
                  className="rounded-[18px] border border-line bg-card p-4 transition hover:border-teal/45 active:scale-[0.99]"
                >
                  <span
                    className="grid h-11 w-11 place-items-center rounded-[14px] text-white"
                    style={{ background: entry.gradient }}
                  >
                    <Icon name={entry.icon} size={22} />
                  </span>
                  <span className="mt-3 block text-[14.5px] font-extrabold leading-snug">{entry.label}</span>
                  <span className="mt-1 block text-[12px] font-semibold leading-snug text-faint">
                    {entry.hint}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {data === null ? (
          <Loading label="Loading Explore…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState message={error} onRetry={() => load(query, topic)} />
          </div>
        ) : (
          <>
            {challenge && !query && topic === "all" && (
              <section
                className="relative mt-4 overflow-hidden rounded-[20px] border border-gold/40 p-5"
                style={{ background: "linear-gradient(135deg,#4a2c07,#173a5e 70%)" }}
                aria-label="Weekly challenge"
              >
                <span className="absolute right-4 top-4 text-gold/80" aria-hidden="true">
                  <Icon name="trophy" size={54} className="[stroke-width:1.4]" />
                </span>
                <Chip tone="gold">WEEKLY CHALLENGE</Chip>
                <h2 className="relative mt-2.5 max-w-[75%] text-lg font-extrabold">{challenge.title}</h2>
                <p className="relative mt-1 max-w-[75%] text-[13.5px] leading-relaxed text-[#e2ecfa]">
                  {challenge.body}
                </p>
                {(challenge.participants !== undefined || challenge.endsAt) && (
                  <p className="relative mt-2 flex flex-wrap gap-x-3 text-[12px] font-extrabold text-gold">
                    {challenge.participants !== undefined && (
                      <span>{challenge.participants.toLocaleString()} participants</span>
                    )}
                    {challenge.endsAt && (
                      <span>
                        Ends{" "}
                        {new Date(challenge.endsAt).toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                  </p>
                )}
                {challenge.joined ? (
                  <p className="relative mt-3.5 inline-flex items-center gap-2 rounded-xl border border-teal/50 bg-teal/15 px-4 py-2.5 text-sm font-extrabold text-teal" role="status">
                    <Icon name="check" size={17} /> Challenge joined — good luck, builder!
                  </p>
                ) : (
                  <button
                    onClick={joinChallenge}
                    disabled={joinBusy}
                    className="relative mt-3.5 min-h-11 rounded-xl bg-gradient-to-br from-[#fcd34d] to-gold-dark px-5 py-2.5 font-extrabold text-[#2b1a00] transition active:scale-95 disabled:opacity-60"
                  >
                    {joinBusy ? "Joining…" : "Join challenge"}
                    {challenge.xp ? ` · +${challenge.xp} XP` : ""}
                  </button>
                )}
                {joinError && (
                  <p className="relative mt-2 text-[13px] font-semibold text-rose" role="alert">
                    {joinError}
                  </p>
                )}
              </section>
            )}

            <h2 className="mb-3 mt-6 text-[16.5px] font-extrabold">
              {query ? `Results for “${query}”` : "Trending now"}
            </h2>
            {data.items.length === 0 ? (
              <EmptyState
                title="Nothing matches that yet"
                body="Try a different search — like “API”, “React” or “CSS” — or pick another topic above."
                action={
                  <button
                    onClick={() => {
                      setQuery("");
                      setTopic("all");
                    }}
                    className="rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 text-sm font-extrabold text-[#03211c] active:scale-95"
                  >
                    Clear search and filters
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {data.items.map((item) => (
                  <ExploreCard key={`${item.kind}-${item.id}`} item={item} />
                ))}
              </div>
            )}

            {!query && topic === "all" && comparisons.length > 0 && (
              <section className="mt-7" aria-label="Compare tools">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <SectionLabel>Which one should you choose?</SectionLabel>
                    <h2 className="mt-1 text-[16.5px] font-extrabold">Compare before you commit</h2>
                  </div>
                  <Link href="/compare" className="shrink-0 text-[13px] font-extrabold text-teal">
                    See all →
                  </Link>
                </div>
                <div className="mt-3 grid gap-3.5 sm:grid-cols-2">
                  {comparisons.map((item) => (
                    <ComparisonCard key={item.slug} item={item} />
                  ))}
                </div>
              </section>
            )}

            {data.learners.length > 0 && (
              <>
                <h2 className="mb-3 mt-7 text-[16.5px] font-extrabold">Trending learners</h2>
                <div className="rounded-[20px] border border-line bg-card px-4 py-1">
                  {data.learners.map((learner, i) => (
                    <div
                      key={learner.id || learner.username}
                      className="flex items-center gap-3 border-b border-line py-3 last:border-b-0"
                    >
                      <span className="w-5 shrink-0 text-center text-[15px] font-extrabold text-gold">{i + 1}</span>
                      <Link href={`/profile/${learner.username}`} aria-label={`${learner.name}'s profile`}>
                        <Avatar name={learner.name} username={learner.username} avatarUrl={learner.avatarUrl} avatarColor={learner.avatarColor} size={36} />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14.5px] font-extrabold">
                          <Link href={`/profile/${learner.username}`} className="hover:text-teal">
                            {learner.name}
                          </Link>
                          {learner.verified && <VerifiedBadge />}
                          {learner.role === "mentor" && <MentorBadge />}
                        </p>
                        <p className="truncate text-[12.5px] text-faint">
                          Level {learner.level}
                          {learner.track ? ` · ${learner.track}` : ""}
                          {learner.streak ? ` · ${learner.streak}-day streak` : ""}
                        </p>
                      </div>
                      {learner.username !== user?.username && (
                        <FollowButton username={learner.username} initialFollowing={learner.isFollowing} />
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
            {!query && <MoreLinks />}
          </>
        )}
      </div>
    </AppShell>
  );
}

function ExploreCard({ item }: { item: ExploreItem }) {
  const topicKey = (item.topic || "").toLowerCase().replace(/\s+/g, "");
  const art =
    artByTopic[topicKey] ||
    artByTopic[Object.keys(artByTopic).find((k) => topicKey.includes(k)) || "foundations"];
  const href =
    item.kind === "concept" && item.slug
      ? `/lesson/${item.slug}`
      : item.author?.username
        ? `/profile/${item.author.username}`
        : "/learn";

  return (
    <Link
      href={href}
      className="block overflow-hidden rounded-[18px] border border-line bg-card text-left transition hover:border-teal/45 active:scale-[0.99]"
    >
      <span className="relative grid h-[92px] place-items-center overflow-hidden" style={{ background: art.gradient }}>
        {(item.level !== undefined || item.topic) && (
          <span className="absolute left-2.5 top-2.5">
            <Chip tone="grey">{item.level !== undefined ? `Level ${item.level}` : item.topic}</Chip>
          </span>
        )}
        <span className="text-[34px] font-extrabold tracking-tight text-white/95" aria-hidden="true">
          {art.glyph}
        </span>
        <span className="absolute inset-x-3.5 bottom-3 flex h-[34px] items-end gap-1.5 opacity-80" aria-hidden="true">
          {[40, 70, 55, 90, 65].map((h, i) => (
            <span key={i} className="flex-1 rounded-t bg-white/50" style={{ height: `${h}%` }} />
          ))}
        </span>
      </span>
      <span className="block p-3.5">
        <span className="line-clamp-2 block min-h-[40px] text-[14.5px] font-extrabold leading-snug">
          {item.title}
        </span>
        <span className="mt-1 flex items-center gap-1.5 truncate text-xs font-bold text-faint">
          {item.learners !== undefined ? (
            <>
              <Icon name="users" size={14} /> {item.learners.toLocaleString()} learners
            </>
          ) : item.author ? (
            <>by {item.author.name}</>
          ) : item.subtitle ? (
            <span className="truncate">{item.subtitle}</span>
          ) : (
            <>Open</>
          )}
        </span>
      </span>
    </Link>
  );
}
