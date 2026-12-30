"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError, type LeaderboardEntry } from "@/lib/api";
import { Icon, VerifiedBadge } from "@/components/icons";
import { AppShell } from "@/components/shell";
import { Avatar, EmptyState, ErrorState, Loading } from "@/components/ui";

type Period = "week" | "all";

const PODIUM_STYLES = [
  { ring: "border-gold/70", badge: "bg-gold text-[#3a2703]", label: "1st", height: "pb-14 pt-9 min-h-[240px] ring-2 ring-gold/60 shadow-[0_18px_40px_rgba(251,191,36,0.18)]" },
  { ring: "border-slate-300/50", badge: "bg-slate-300 text-slate-900", label: "2nd", height: "pb-6 pt-6 min-h-[196px]" },
  { ring: "border-amber-600/60", badge: "bg-amber-600 text-white", label: "3rd", height: "pb-5 pt-6 min-h-[178px]" },
];

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<Period>("week");
  const [loaded, setLoaded] = useState<{
    period: Period;
    entries: LeaderboardEntry[];
    me: LeaderboardEntry | null;
    error: string;
  } | null>(null);
  const entries = loaded && loaded.period === period ? loaded.entries : null;
  const me = loaded && loaded.period === period ? loaded.me : null;
  const error = loaded && loaded.period === period ? loaded.error : "";

  useEffect(() => {
    let cancelled = false;
    api
      .leaderboard(period)
      .then((data) => {
        if (!cancelled) setLoaded({ period, entries: data.entries, me: data.me, error: "" });
      })
      .catch((e) => {
        if (!cancelled)
          setLoaded({
            period,
            entries: [],
            me: null,
            error:
              e instanceof ApiError
                ? e.message
                : "Could not load the leaderboard. Please try again.",
          });
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  const podium = entries ? [entries[1], entries[0], entries[2]].filter(Boolean) : [];
  const rest = entries ? entries.slice(3) : [];
  const meInList = entries?.some((e) => e.isMe);

  return (
    <AppShell>
      <div className="fade-up">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2.5 text-[25px] font-extrabold tracking-tight">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-linear-to-br from-gold to-gold-dark text-[#3a2703]">
                <Icon name="trophy" size={22} />
              </span>
              Leaderboard
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              {period === "week"
                ? "XP earned in the last 7 days. Small steps, proven daily."
                : "Total XP since day one. Consistency wins."}
            </p>
          </div>
          <div className="flex rounded-2xl border border-line bg-card p-1" role="tablist" aria-label="Leaderboard period">
            {(
              [
                ["week", "This week"],
                ["all", "All time"],
              ] as [Period, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={period === value}
                onClick={() => setPeriod(value)}
                className={`rounded-xl px-4 py-2 text-sm font-extrabold transition ${
                  period === value
                    ? "bg-linear-to-br from-teal to-teal-dark text-[#03211c]"
                    : "text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {entries === null && (
          <div className="mt-8">
            <Loading label="Loading leaderboard…" />
          </div>
        )}
        {error && (
          <div className="mt-8">
            <ErrorState message={error} />
          </div>
        )}
        {entries !== null && !error && entries.length === 0 && (
          <div className="mt-8">
            <EmptyState
              title="No XP yet this week"
              body="Complete a lesson or a daily mission and you will be the first name on this board."
            />
          </div>
        )}

        {entries !== null && entries.length > 0 && (
          <>
            {/* Podium: 2nd · 1st · 3rd */}
            <div className="mt-7 grid grid-cols-3 items-end gap-3">
              {podium.map((entry) => {
                const style = PODIUM_STYLES[entry.rank - 1];
                const isFirst = entry.rank === 1;
                return (
                  <Link
                    key={entry.username}
                    href={`/profile/${entry.username}`}
                    className={`relative flex flex-col items-center rounded-[20px] border bg-card px-2 text-center transition hover:border-teal/45 ${style.ring} ${style.height} ${
                      entry.isMe ? "outline-2 outline-teal/70" : ""
                    }`}
                  >
                    <span
                      className={`absolute -top-3 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${style.badge}`}
                    >
                      {style.label}
                    </span>
                    <Avatar
                      name={entry.name}
                      username={entry.username}
                      avatarColor={entry.avatarColor}
                      size={isFirst ? 76 : 52}
                    />
                    <span className="mt-2.5 flex max-w-full items-center gap-1 text-sm font-extrabold">
                      <span className="truncate">{entry.name}</span>
                      {entry.verified && <VerifiedBadge size={15} />}
                    </span>
                    <span className="text-[12px] text-faint">@{entry.username}</span>
                    <span className={`mt-2 font-extrabold ${isFirst ? "text-xl text-gold" : "text-base text-teal"}`}>
                      {entry.score.toLocaleString()} XP
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-[12px] font-bold text-muted">
                      <Icon name="flame" size={13} /> {entry.streak}d · Level {entry.level}
                    </span>
                    {entry.isMe && (
                      <span className="mt-2 rounded-full bg-teal/15 px-2 py-0.5 text-[11px] font-extrabold text-teal">
                        You
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            {rest.length > 0 && (
              <ol className="mt-5 overflow-hidden rounded-[20px] border border-line bg-card">
                {rest.map((entry) => (
                  <li key={entry.username} className="border-b border-line last:border-b-0">
                    <Link
                      href={`/profile/${entry.username}`}
                      className={`flex items-center gap-3 px-4 py-3 transition hover:bg-card-2 ${
                        entry.isMe ? "bg-teal/10" : ""
                      }`}
                    >
                      <span className="w-8 shrink-0 text-center text-sm font-extrabold text-faint">
                        {entry.rank}
                      </span>
                      <Avatar
                        name={entry.name}
                        username={entry.username}
                        avatarColor={entry.avatarColor}
                        size={42}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 font-extrabold">
                          <span className="truncate">{entry.name}</span>
                          {entry.verified && <VerifiedBadge size={15} />}
                          {entry.isMe && (
                            <span className="rounded-full bg-teal/15 px-2 py-0.5 text-[11px] font-extrabold text-teal">
                              You
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[12.5px] text-faint">
                          @{entry.username} · Level {entry.level}
                          {entry.role === "mentor" ? " · Mentor" : ""}
                        </span>
                      </span>
                      <span className="hidden shrink-0 items-center gap-1 text-[13px] font-bold text-muted sm:flex">
                        <Icon name="flame" size={14} /> {entry.streak}d
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-extrabold text-teal">
                          {entry.score.toLocaleString()} XP
                        </span>
                        <span className="block text-[11.5px] text-faint">
                          {period === "week"
                            ? `${entry.xp.toLocaleString()} total`
                            : `${entry.weekXp.toLocaleString()} this week`}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}

            {me && !meInList && (
              <div className="mt-5 flex items-center gap-3 rounded-[20px] border border-teal/45 bg-teal/10 px-4 py-3">
                <span className="w-8 shrink-0 text-center text-sm font-extrabold text-teal">
                  {me.rank}
                </span>
                <Avatar name={me.name} username={me.username} avatarColor={me.avatarColor} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">
                    {me.name} <span className="text-teal">(you)</span>
                  </span>
                  <span className="block text-[12.5px] text-muted">
                    Level {me.level} · {me.streak} day streak
                  </span>
                </span>
                <span className="shrink-0 font-extrabold text-teal">
                  {me.score.toLocaleString()} XP
                </span>
              </div>
            )}

            <p className="mt-5 text-center text-[12.5px] text-faint">
              Earn XP from lessons, revision, daily missions, reels and interviews.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}
