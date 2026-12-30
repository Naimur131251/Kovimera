"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { AppNotification } from "@/lib/types";
import { Icon, type IconName } from "@/components/icons";
import { AppShell } from "@/components/shell";
import { Avatar, EmptyState, ErrorState, Loading, timeAgo } from "@/components/ui";

const typeIcons: Record<string, IconName> = {
  message: "message",
  group: "users",
  group_post: "users",
  revision: "refresh",
  mentor: "graduation",
  endorsement: "graduation",
  challenge: "trophy",
  follow: "users",
  reaction: "bulb",
  comment: "message",
  streak: "flame",
  mission: "target",
  story: "spark",
  mistake: "notebook",
};

function linkForType(type: string | undefined, actorUsername?: string): string | null {
  switch (type) {
    case "message":
      return actorUsername ? `/messages/${actorUsername}` : "/messages";
    case "group":
    case "group_post":
      return "/groups";
    case "revision":
      return "/revision";
    case "mentor":
    case "endorsement":
      return "/mentors";
    case "challenge":
      return "/explore";
    case "mission":
      return "/home";
    case "mistake":
      return "/notebook";
    default:
      return null;
  }
}

export default function NotificationsPage() {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);

  const load = useCallback(() => {
    api
      .notifications()
      .then(setItems)
      .catch((e: unknown) => {
        setItems([]);
        setError(e instanceof ApiError ? e.message : "Could not load notifications.");
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unread = items?.filter((n) => !n.read).length || 0;

  async function markAllRead() {
    if (!items || marking) return;
    setMarking(true);
    const previous = items;
    setItems(items.map((n) => ({ ...n, read: true })));
    try {
      await api.markAllRead();
    } catch (e) {
      setItems(previous);
      setError(e instanceof ApiError ? e.message : "Could not mark notifications as read.");
    } finally {
      setMarking(false);
    }
  }

  return (
    <AppShell>
      <div className="fade-up">
        <header className="flex items-start gap-3">
          <div>
            <h1 className="text-[25px] font-extrabold tracking-tight">Notifications</h1>
            <p className="mt-1 text-[13.5px] text-muted">
              {unread > 0 ? `${unread} unread — messages, groups, revision and milestones.` : "Messages, groups, revision and milestones."}
            </p>
          </div>
          {unread > 0 && (
            <button
              onClick={markAllRead}
              disabled={marking}
              className="ml-auto shrink-0 rounded-xl border border-teal/40 bg-teal/15 px-3.5 py-2.5 text-[13px] font-extrabold text-teal active:scale-95 disabled:opacity-60"
            >
              {marking ? "Marking…" : "Mark all read"}
            </button>
          )}
        </header>

        <div className="mt-5">
          {items === null ? (
            <Loading label="Loading notifications…" />
          ) : error && items.length === 0 ? (
            <ErrorState message={error} onRetry={() => { setError(""); setItems(null); load(); }} />
          ) : items.length === 0 ? (
            <EmptyState
              title="All caught up"
              body="When someone reacts to your proof, answers your question or follows you, it will show up here."
              action={
                <Link
                  href="/home"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 text-sm font-extrabold text-[#03211c] active:scale-95"
                >
                  Back to feed <Icon name="arrowRight" size={16} />
                </Link>
              }
            />
          ) : (
            <>
              {error && (
                <p className="mb-3 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
                  {error}
                </p>
              )}
              <ul className="overflow-hidden rounded-[20px] border border-line bg-card">
                {items.map((n) => {
                  const content = (
                    <>
                      {n.actor ? (
                        <span className="relative shrink-0">
                          <Avatar name={n.actor.name} username={n.actor.username} avatarUrl={n.actor.avatarUrl} avatarColor={n.actor.avatarColor} size={40} />
                          {n.type && typeIcons[n.type] && (
                            <span className="absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-card bg-teal text-[#03211c]">
                              <Icon name={typeIcons[n.type]} size={10} />
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal/15 text-teal">
                          <Icon name={(n.type && typeIcons[n.type]) || "bell"} size={19} />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[14px] leading-relaxed ${n.read ? "text-muted" : "font-semibold text-ink"}`}>
                          {n.text}
                        </span>
                        {n.createdAt && (
                          <span className="mt-0.5 block text-xs font-bold text-faint">{timeAgo(n.createdAt)} ago</span>
                        )}
                      </span>
                      {!n.read && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-teal" aria-label="Unread" />}
                    </>
                  );
                  const className = `flex items-start gap-3 border-b border-line px-4 py-3.5 last:border-b-0 ${
                    n.read ? "" : "bg-teal/[0.06]"
                  }`;
                  const internalLink =
                    n.link && n.link.startsWith("/")
                      ? n.link
                      : linkForType(n.type, n.actor?.username) ||
                        (n.actor?.username ? `/profile/${n.actor.username}` : null);
                  return (
                    <li key={n.id}>
                      {internalLink ? (
                        <Link href={internalLink} className={`${className} transition hover:bg-card-2/60`}>
                          {content}
                        </Link>
                      ) : (
                        <div className={className}>{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
