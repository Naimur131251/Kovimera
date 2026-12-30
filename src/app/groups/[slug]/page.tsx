"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Group, Post } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell } from "@/components/shell";
import { JoinGroupButton } from "@/components/group-join";
import { Chip, EmptyState, ErrorState, Loading, PageHeader, PostCard, SectionLabel, primaryBtn } from "@/components/ui";

export default function GroupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { user } = useAuth();
  const [group, setGroup] = useState<Group | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api
      .group(slug)
      .then((data) => {
        setGroup(data.group);
        setPosts(data.posts);
        setError("");
      })
      .catch((e: unknown) =>
        setError(
          e instanceof ApiError
            ? e.status === 404
              ? "We couldn't find that group. It may have been removed."
              : e.message
            : "Could not load this group.",
        ),
      );
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AppShell>
      <div className="fade-up">
        {group === null && !error ? (
          <Loading label="Loading group…" />
        ) : error ? (
          <>
            <PageHeader title="Group" backHref="/groups" />
            <div className="mt-5">
              <ErrorState message={error} onRetry={() => { setError(""); load(); }} />
            </div>
          </>
        ) : group ? (
          <>
            <PageHeader title={group.name} backHref="/groups" />
            <section
              className="relative mt-4 overflow-hidden rounded-[22px] border border-line-2 p-5"
              style={{ background: "linear-gradient(140deg,#12315e,#0c2c4a)" }}
              aria-label="Group details"
            >
              <div className="flex items-start gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[20px] bg-teal/15 text-[32px]" aria-hidden="true">
                  {group.emoji || "💬"}
                </span>
                <div className="min-w-0 flex-1">
                  {group.description && (
                    <p className="text-[14px] leading-relaxed text-[#d8e4f5]">{group.description}</p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {group.track && <Chip>{group.track}</Chip>}
                    {group.level !== undefined && <Chip tone="gold">Level {group.level}</Chip>}
                    <Chip tone="grey">
                      <Icon name="users" size={13} /> {group.memberCount.toLocaleString()} members
                    </Chip>
                    <Chip tone="grey">{group.postCount} posts</Chip>
                  </div>
                </div>
                <JoinGroupButton
                  group={group}
                  onChange={(joined, memberCount) =>
                    setGroup({ ...group, joined, memberCount: memberCount ?? group.memberCount })
                  }
                />
              </div>
              {group.joined ? (
                <Link
                  href={`/create?group=${encodeURIComponent(group.slug)}`}
                  className={`${primaryBtn} mt-4 min-h-12 w-full text-[15px]`}
                >
                  <Icon name="plus" size={18} /> Post in {group.name}
                </Link>
              ) : (
                <p className="mt-4 rounded-2xl bg-navy/50 px-4 py-3 text-center text-[13px] font-semibold text-muted">
                  Join the group to post and cheer each other on.
                </p>
              )}
            </section>

            <SectionLabel className="mt-6">Group posts</SectionLabel>
            <div className="mt-2.5 space-y-3.5">
              {posts.length === 0 ? (
                <EmptyState
                  title="No posts in this group yet"
                  body={
                    group.joined
                      ? "Start the conversation — share a win, a project or a question."
                      : "Join the group and be the first to share something."
                  }
                  action={
                    group.joined ? (
                      <Link href={`/create?group=${encodeURIComponent(group.slug)}`} className={primaryBtn}>
                        Write the first post <Icon name="arrowRight" size={16} />
                      </Link>
                    ) : undefined
                  }
                />
              ) : (
                posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUsername={user?.username}
                    onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
                  />
                ))
              )}
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
