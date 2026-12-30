"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { PostType } from "@/lib/types";
import { Icon, type IconName } from "@/components/icons";
import { AppShell } from "@/components/shell";

const types: { key: PostType; label: string; hint: string; icon: IconName; color: string }[] = [
  {
    key: "project",
    label: "Share a project",
    hint: "Live link + what you learned",
    icon: "rocket",
    color: "bg-teal/15 text-teal border-teal/40",
  },
  {
    key: "progress",
    label: "Post your progress",
    hint: "Streaks, levels and milestones",
    icon: "trophy",
    color: "bg-[#38bdf8]/15 text-[#38bdf8] border-[#38bdf8]/40",
  },
  {
    key: "question",
    label: "Ask a question",
    hint: "Stuck? Someone has been there",
    icon: "bulb",
    color: "bg-gold/15 text-gold border-gold/40",
  },
];

export default function CreatePage() {
  return (
    <Suspense fallback={null}>
      <CreateForm />
    </Suspense>
  );
}

function CreateForm() {
  const groupSlug = useSearchParams().get("group") || undefined;
  const [groupName, setGroupName] = useState("");
  const router = useRouter();
  const [type, setType] = useState<PostType>("project");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!groupSlug) return;
    api.group(groupSlug).then((d) => setGroupName(d.group.name)).catch(() => undefined);
  }, [groupSlug]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) {
      setError("Give your post a short title (at least 3 characters).");
      return;
    }
    if (body.trim().length < 10) {
      setError("Tell the story a little more — at least 10 characters in the details.");
      return;
    }
    const cleanLink = link.trim();
    if (cleanLink && !/^https?:\/\/[^\s]+\.[^\s]+$/.test(cleanLink)) {
      setError("That link doesn't look complete. It should start with https://");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await api.createPost({
        type,
        title: title.trim(),
        body: body.trim(),
        tags: tags
          .split(/[,\s]+/)
          .map((t) => t.replace(/^#/, "").trim())
          .filter(Boolean)
          .slice(0, 6),
        link: cleanLink || undefined,
        groupSlug,
      });
      router.push(groupSlug ? `/groups/${groupSlug}` : "/home");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not publish. Please try again.");
      setBusy(false);
    }
  }

  const inputClass =
    "min-h-12 w-full rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink placeholder:text-faint";

  return (
    <AppShell>
      <div className="fade-up">
        <header>
          <h1 className="text-[25px] font-extrabold tracking-tight">Share your proof</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            Learning in public keeps you consistent — and gets you noticed.
          </p>
        </header>

        {groupSlug && (
          <p className="mt-4 flex items-center gap-2 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-bold text-[#fdeec9]" role="status">
            <Icon name="users" size={18} className="shrink-0 text-gold" />
            Posting in{" "}
            <Link href={`/groups/${groupSlug}`} className="font-extrabold text-gold underline">
              {groupName || groupSlug}
            </Link>
            <Link href="/create" className="ml-auto shrink-0 text-[12.5px] font-extrabold text-muted underline">
              Post to feed instead
            </Link>
          </p>
        )}

        <div className="mt-5 grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Post type">
          {types.map((t) => (
            <button
              key={t.key}
              role="radio"
              aria-checked={type === t.key}
              onClick={() => setType(t.key)}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.98] sm:flex-col sm:items-start ${
                type === t.key ? "border-teal bg-teal/10" : "border-line bg-card hover:border-line-2"
              }`}
            >
              <span className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[13px] border ${t.color}`}>
                <Icon name={t.icon} size={22} />
              </span>
              <span>
                <b className="block text-[15px]">{t.label}</b>
                <span className="block text-[12.5px] text-muted">{t.hint}</span>
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={submit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="title" className="mb-1.5 block text-sm font-bold">
              Title
            </label>
            <input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "project"
                  ? "Shipped my first live weather dashboard"
                  : type === "question"
                    ? "Why does fetch() fail in the browser but work in Postman?"
                    : "Level 2 complete — verified!"
              }
              maxLength={120}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="body" className="mb-1.5 block text-sm font-bold">
              Details
            </label>
            <textarea
              id="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="What did you build, learn or get stuck on? What would help the next learner?"
              rows={6}
              maxLength={2000}
              className={`${inputClass} resize-y py-3.5 leading-relaxed`}
            />
            <p className="mt-1.5 text-right text-xs text-faint">{body.length}/2000</p>
          </div>
          <div>
            <label htmlFor="link" className="mb-1.5 block text-sm font-bold">
              Link <span className="font-semibold text-faint">(live demo, code, or resource — optional)</span>
            </label>
            <input
              id="link"
              type="url"
              inputMode="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://your-project.example.com"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="tags" className="mb-1.5 block text-sm font-bold">
              Tags <span className="font-semibold text-faint">(comma separated, up to 6)</span>
            </label>
            <input
              id="tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="JavaScript, REST API, Project proof"
              className={inputClass}
            />
          </div>

          {error && (
            <p className="rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
              {error}
            </p>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => router.back()}
              className="min-h-13 rounded-2xl border border-line-2 bg-card px-5 py-3.5 font-extrabold text-muted active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3.5 font-extrabold text-[#03211c] transition active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? "Publishing…" : groupSlug ? "Publish to group" : "Publish to feed"}
              <Icon name="arrowRight" size={18} />
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
