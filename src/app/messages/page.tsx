"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Conversation, StudyBuddy } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import {
  Avatar,
  EmptyState,
  ErrorState,
  Loading,
  MentorBadge,
  PageHeader,
  SectionLabel,
  primaryBtn,
  timeAgo,
} from "@/components/ui";
import { VerifiedBadge } from "@/components/icons";

export default function MessagesPage() {
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [buddies, setBuddies] = useState<StudyBuddy[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    Promise.allSettled([api.conversations(), api.studyBuddies()]).then(([c, b]) => {
      if (c.status === "fulfilled") {
        setConversations(c.value);
        setError("");
      } else {
        setConversations([]);
        setError(
          c.reason instanceof ApiError ? c.reason.message : "Could not load your messages.",
        );
      }
      if (b.status === "fulfilled") setBuddies(b.value);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const known = new Set((conversations || []).map((c) => c.user.username));
  const suggestions = buddies.filter((b) => b.user.username && !known.has(b.user.username));

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <PageHeader
          title="Messages"
          subtitle="Ask, answer and keep each other going — learning is easier together."
        />

        <div className="mt-5">
          {conversations === null ? (
            <Loading label="Loading messages…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setConversations(null); load(); }} />
          ) : conversations.length === 0 ? (
            <EmptyState
              title="No conversations yet"
              body="Say hello to a study buddy below — one small message can start a great habit."
              action={
                suggestions.length === 0 ? (
                  <Link href="/explore" className={primaryBtn}>
                    Find learners in Explore <Icon name="arrowRight" size={16} />
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <>
              <SectionLabel>Conversations</SectionLabel>
              <ul className="mt-2.5 overflow-hidden rounded-[20px] border border-line bg-card">
                {conversations.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/messages/${c.user.username}`}
                      className="flex min-h-16 items-center gap-3 border-b border-line px-4 py-3 transition last:border-b-0 hover:bg-card-2/60 active:scale-[0.99]"
                    >
                      <Avatar name={c.user.name} username={c.user.username} avatarUrl={c.user.avatarUrl} avatarColor={c.user.avatarColor} size={46} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 truncate text-[15px] font-extrabold">
                          {c.user.name}
                          {c.user.verified && <VerifiedBadge size={14} />}
                          {c.user.role === "mentor" && <MentorBadge />}
                        </span>
                        <span className={`block truncate text-[13px] ${c.unread > 0 ? "font-bold text-ink" : "text-muted"}`}>
                          {c.lastMessage || "Start the conversation"}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        {c.updatedAt && (
                          <span className="text-[11px] font-bold text-faint">{timeAgo(c.updatedAt)}</span>
                        )}
                        {c.unread > 0 && (
                          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-[11px] font-extrabold text-white">
                            {c.unread}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {suggestions.length > 0 && (
          <section className="mt-7" aria-label="Study buddy suggestions">
            <SectionLabel>Study buddies for you</SectionLabel>
            <p className="mt-1 text-[13px] text-muted">
              Learners on a similar path — a buddy makes streaks stick.
            </p>
            <div className="mt-3 space-y-3">
              {suggestions.map((buddy) => (
                <article key={buddy.user.username} className="rounded-[20px] border border-line bg-card p-4">
                  <div className="flex items-center gap-3">
                    <Link href={`/profile/${buddy.user.username}`} aria-label={`${buddy.user.name}'s profile`}>
                      <Avatar name={buddy.user.name} username={buddy.user.username} avatarUrl={buddy.user.avatarUrl} avatarColor={buddy.user.avatarColor} size={46} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-extrabold">
                        <Link href={`/profile/${buddy.user.username}`} className="hover:text-teal">
                          {buddy.user.name}
                        </Link>
                        {buddy.user.verified && <VerifiedBadge size={14} />}
                        {buddy.user.role === "mentor" && <MentorBadge />}
                      </p>
                      <p className="truncate text-[12.5px] font-semibold text-faint">
                        {buddy.reason ||
                          (buddy.user.level !== undefined ? `Level ${buddy.user.level} learner` : "Fellow learner")}
                      </p>
                    </div>
                    <Link
                      href={`/messages/${buddy.user.username}`}
                      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-br from-teal to-teal-dark px-4 py-2 text-[13px] font-extrabold text-[#03211c] transition active:scale-95"
                    >
                      <Icon name="message" size={15} /> Message
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
