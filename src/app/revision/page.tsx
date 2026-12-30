"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { RevisionAnswer, RevisionData, RevisionItem } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import {
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  ProgressBar,
  SectionLabel,
  primaryBtn,
} from "@/components/ui";

function dueLabel(iso?: string): string {
  if (!iso) return "";
  const diff = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diff)) return "";
  const days = Math.round(diff / 86400000);
  if (days <= 0) return "due today";
  if (days === 1) return "tomorrow";
  if (days < 30) return `in ${days} days`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function RevisionPage() {
  const [data, setData] = useState<RevisionData | null>(null);
  const [error, setError] = useState("");
  const [doneSlugs, setDoneSlugs] = useState<Set<string>>(new Set());
  const [earned, setEarned] = useState(0);

  const load = useCallback(() => {
    api
      .revision()
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((e: unknown) => {
        setData({ due: [], upcoming: [], dueCount: 0 });
        setError(e instanceof ApiError ? e.message : "Could not load revision.");
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const due = data?.due || [];
  const remaining = due.filter((d) => !doneSlugs.has(d.slug)).length;

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <PageHeader
          title="Revision"
          subtitle="Short quizzes at the right moment — so concepts actually stay with you."
        />

        {data !== null && !error && due.length > 0 && (
          <section className="mt-4 rounded-[20px] border border-line bg-card p-5" aria-label="Revision progress">
            <div className="flex items-end gap-3">
              <p className="text-[34px] font-extrabold leading-none text-teal">{remaining}</p>
              <div className="pb-0.5">
                <p className="text-[13px] font-extrabold">{remaining === 1 ? "quiz left today" : "quizzes left today"}</p>
                <p className="text-[12px] font-semibold text-faint">
                  {doneSlugs.size} done{earned > 0 ? ` · +${earned} XP earned` : ""}
                </p>
              </div>
            </div>
            <div className="mt-3.5">
              <ProgressBar percent={due.length ? (doneSlugs.size / due.length) * 100 : 100} />
            </div>
          </section>
        )}

        <div className="mt-5">
          {data === null ? (
            <Loading label="Checking what's due…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setData(null); load(); }} />
          ) : due.length === 0 ? (
            <EmptyState
              title="All caught up — nothing due 🎉"
              body="Your memory is in great shape. Learn a new concept and it will join the revision queue automatically."
              action={
                <div className="flex flex-wrap justify-center gap-2.5">
                  <Link href="/learn" className={primaryBtn}>
                    Continue learning <Icon name="arrowRight" size={16} />
                  </Link>
                  <Link
                    href="/notebook"
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-2 bg-card px-4 py-2.5 text-sm font-extrabold text-muted active:scale-95"
                  >
                    <Icon name="notebook" size={16} /> Mistake Notebook
                  </Link>
                </div>
              }
            />
          ) : remaining === 0 ? (
            <div className="pop-in rounded-[20px] border border-teal/45 bg-teal/10 p-6 text-center" role="status">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-teal to-teal-dark text-[#03211c]">
                <Icon name="check" size={28} className="[stroke-width:3]" />
              </span>
              <p className="mt-3 text-[17px] font-extrabold">Revision done for today!</p>
              <p className="mt-1 text-sm text-muted">
                {earned > 0 ? `You earned +${earned} XP. ` : ""}These concepts will come back later,
                right before you would forget them.
              </p>
              <Link href="/learn" className={`${primaryBtn} mt-4`}>
                Back to your path <Icon name="arrowRight" size={16} />
              </Link>
            </div>
          ) : null}

          {data !== null && !error && due.length > 0 && (
            <div className="mt-5 space-y-3.5">
              {due.map((item) => (
                <RevisionCard
                  key={item.slug}
                  item={item}
                  onAnswered={(result) => {
                    setDoneSlugs((prev) => new Set(prev).add(item.slug));
                    setEarned((xp) => xp + result.xpAwarded);
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {data !== null && !error && data.upcoming.length > 0 && (
          <section className="mt-7" aria-label="Upcoming revision">
            <SectionLabel>Coming up</SectionLabel>
            <div className="mt-2.5 overflow-hidden rounded-[20px] border border-line bg-card">
              {data.upcoming.map((item) => (
                <Link
                  key={item.slug}
                  href={`/lesson/${item.slug}`}
                  className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-3 transition last:border-b-0 hover:bg-card-2/60 active:scale-[0.99]"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-[rgba(148,190,233,0.12)] text-muted">
                    <Icon name="clock" size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-extrabold">{item.title}</span>
                    <span className="block truncate text-[12px] font-semibold text-faint">
                      {[item.track, item.level !== undefined ? `Level ${item.level}` : "", item.stage !== undefined ? `Stage ${item.stage}` : ""]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <Chip tone="grey">{dueLabel(item.dueAt) || "soon"}</Chip>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

function RevisionCard({
  item,
  onAnswered,
}: {
  item: RevisionItem;
  onAnswered: (result: RevisionAnswer) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<RevisionAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function answer(index: number) {
    if (result || busy) return;
    setPicked(index);
    setBusy(true);
    setError("");
    try {
      const res = await api.answerRevision(item.slug, index);
      setResult(res);
      onAnswered(res);
    } catch (e) {
      setPicked(null);
      setError(e instanceof ApiError ? e.message : "Could not check your answer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[20px] border border-line bg-card p-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip tone="gold">
          <Icon name="refresh" size={12} /> Due {dueLabel(item.dueAt) || "now"}
        </Chip>
        {item.track && <Chip>{item.track}</Chip>}
        {item.level !== undefined && <Chip tone="grey">Level {item.level}</Chip>}
        <Link href={`/lesson/${item.slug}`} className="ml-auto text-[12.5px] font-extrabold text-teal">
          Re-read lesson
        </Link>
      </div>
      <h2 className="mt-2.5 text-[16.5px] font-extrabold">{item.title}</h2>

      {item.quiz ? (
        <>
          <p className="mt-1.5 text-[14.5px] font-semibold leading-relaxed text-[#e2ecfa]">
            {item.quiz.question}
          </p>
          <div className="mt-3.5 space-y-2.5">
            {item.quiz.options.map((option, i) => {
              const isPicked = picked === i;
              const state = result
                ? isPicked
                  ? result.correct
                    ? "border-mint bg-mint/15"
                    : "border-rose bg-rose/10"
                  : "border-line bg-navy/40 opacity-60"
                : isPicked
                  ? "border-teal bg-teal/10"
                  : "border-line-2 bg-navy/60 hover:border-teal/50";
              return (
                <button
                  key={i}
                  onClick={() => answer(i)}
                  disabled={Boolean(result) || busy}
                  aria-pressed={isPicked}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border-[1.5px] px-4 py-3 text-left text-sm font-bold leading-snug transition active:scale-[0.99] disabled:cursor-default ${state}`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12.5px] font-extrabold ${
                      result && isPicked
                        ? result.correct
                          ? "bg-mint text-[#052e1d]"
                          : "bg-rose text-[#3b0712]"
                        : "bg-[rgba(148,190,233,0.14)] text-muted"
                    }`}
                  >
                    {result && isPicked ? (
                      <Icon name={result.correct ? "check" : "x"} size={15} className="[stroke-width:3.2]" />
                    ) : (
                      String.fromCharCode(65 + i)
                    )}
                  </span>
                  {option}
                </button>
              );
            })}
          </div>
          {busy && <p className="mt-3 text-[13px] font-semibold text-muted">Checking…</p>}
          {error && (
            <p className="mt-3 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-2.5 text-[13px] font-semibold text-rose" role="alert">
              {error}
            </p>
          )}
          {result && (
            <div
              role="status"
              className={`pop-in mt-3.5 rounded-2xl border px-4 py-3 text-[13.5px] leading-relaxed ${
                result.correct
                  ? "border-mint/40 bg-mint/10 text-[#d1fae5]"
                  : "border-rose/40 bg-rose/10 text-[#ffe4e6]"
              }`}
            >
              <b>{result.correct ? "Exactly right! " : "Not quite — now it will stick. "}</b>
              {result.explanation || ""}
              <span className="mt-1.5 flex flex-wrap gap-x-3 font-extrabold">
                {result.xpAwarded > 0 && <span className="text-gold">+{result.xpAwarded} XP</span>}
                {result.nextDueAt && (
                  <span className="text-muted">Next revision {dueLabel(result.nextDueAt)}</span>
                )}
              </span>
            </div>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">
          Quick refresh:{" "}
          <Link href={`/lesson/${item.slug}`} className="font-extrabold text-teal underline">
            open the lesson
          </Link>{" "}
          to revise this concept.
        </p>
      )}
    </article>
  );
}
