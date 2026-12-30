"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Group } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { JoinGroupButton } from "@/components/group-join";
import {
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  SectionLabel,
  ghostBtn,
  inputClass,
  primaryBtn,
} from "@/components/ui";

const emojiChoices = ["💬", "🚀", "🎯", "🧠", "💻", "🐍", "🎨", "🔥"];

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [emoji, setEmoji] = useState(emojiChoices[0]);
  const [busy, setBusy] = useState(false);
  const [createError, setCreateError] = useState("");

  const load = useCallback(() => {
    api
      .groups()
      .then((list) => {
        setGroups(list);
        setError("");
      })
      .catch((e: unknown) => {
        setGroups([]);
        setError(e instanceof ApiError ? e.message : "Could not load groups.");
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = groups || [];
    const filtered = q
      ? list.filter((g) =>
          `${g.name} ${g.description || ""} ${g.track || ""}`.toLowerCase().includes(q),
        )
      : list;
    return [...filtered].sort((a, b) => Number(b.joined) - Number(a.joined));
  }, [groups, query]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 3) {
      setCreateError("Give your group a name (at least 3 characters).");
      return;
    }
    setBusy(true);
    setCreateError("");
    try {
      const group = await api.createGroup({
        name: name.trim(),
        description: description.trim() || undefined,
        emoji,
      });
      router.push(`/groups/${group.slug}`);
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : "Could not create the group.");
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <PageHeader
          title="Groups"
          subtitle="Find your people — same track, same level, same goal."
          action={
            <button onClick={() => setCreating((v) => !v)} className={`${primaryBtn} shrink-0`} aria-expanded={creating}>
              <Icon name="plus" size={17} /> New group
            </button>
          }
        />

        {creating && (
          <form onSubmit={create} className="pop-in mt-4 rounded-[20px] border border-teal/40 bg-card p-5">
            <SectionLabel>Start a group</SectionLabel>
            <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Group emoji">
              {emojiChoices.map((e) => (
                <button
                  key={e}
                  type="button"
                  role="radio"
                  aria-checked={emoji === e}
                  onClick={() => setEmoji(e)}
                  className={`grid h-11 w-11 place-items-center rounded-2xl border text-[19px] transition active:scale-90 ${
                    emoji === e ? "border-teal bg-teal/15" : "border-line bg-navy/50"
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
            <label className="mt-4 block text-sm font-bold" htmlFor="group-name">Group name</label>
            <input
              id="group-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="Level 2 JavaScript buddies"
              className={`${inputClass} mt-1.5`}
            />
            <label className="mt-4 block text-sm font-bold" htmlFor="group-desc">
              What is it for? <span className="font-semibold text-faint">(optional)</span>
            </label>
            <textarea
              id="group-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={240}
              rows={2}
              placeholder="Daily check-ins, project reviews and doubt clearing…"
              className={`${inputClass} mt-1.5 resize-none py-3 leading-relaxed`}
            />
            {createError && (
              <p className="mt-3 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
                {createError}
              </p>
            )}
            <div className="mt-4 flex gap-2.5">
              <button type="button" onClick={() => setCreating(false)} className={ghostBtn}>
                Cancel
              </button>
              <button type="submit" disabled={busy} className={`${primaryBtn} flex-1`}>
                {busy ? "Creating…" : "Create group"}
              </button>
            </div>
          </form>
        )}

        <label className="mt-4 flex items-center gap-2.5 rounded-2xl border border-line-2 bg-card py-1 pl-4 pr-2 text-faint focus-within:border-teal/60">
          <Icon name="search" size={20} />
          <span className="sr-only">Search groups</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search groups…"
            className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Clear search" className="grid h-9 w-9 place-items-center rounded-full text-muted active:scale-95">
              <Icon name="x" size={17} />
            </button>
          )}
        </label>

        <div className="mt-5">
          {groups === null ? (
            <Loading label="Loading groups…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setGroups(null); load(); }} />
          ) : visible.length === 0 ? (
            <EmptyState
              title={query ? "No group matches that yet" : "No groups yet — start the first one"}
              body={
                query
                  ? "Try a shorter search, or create the group you were looking for."
                  : "A small group with the same goal keeps everyone consistent."
              }
              action={
                query ? (
                  <button onClick={() => setQuery("")} className={primaryBtn}>
                    Clear search
                  </button>
                ) : (
                  <button onClick={() => setCreating(true)} className={primaryBtn}>
                    <Icon name="plus" size={16} /> Create a group
                  </button>
                )
              }
            />
          ) : (
            <>
              <SectionLabel>{visible.some((g) => g.joined) ? "Your groups first" : "All groups"}</SectionLabel>
              <div className="mt-2.5 space-y-3">
                {visible.map((group) => (
                  <article key={group.id} className="rounded-[20px] border border-line bg-card p-4 sm:p-5">
                    <div className="flex items-start gap-3.5">
                      <Link
                        href={`/groups/${group.slug}`}
                        aria-label={`Open ${group.name}`}
                        className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[16px] bg-teal/15 text-[24px]"
                      >
                        {group.emoji || "💬"}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-[16px] font-extrabold">
                          <Link href={`/groups/${group.slug}`} className="hover:text-teal">
                            {group.name}
                          </Link>
                        </h2>
                        {group.description && (
                          <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-muted">
                            {group.description}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-1.5">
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
                          setGroups((prev) =>
                            prev
                              ? prev.map((g) =>
                                  g.id === group.id
                                    ? { ...g, joined, memberCount: memberCount ?? g.memberCount }
                                    : g,
                                )
                              : prev,
                          )
                        }
                      />
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
