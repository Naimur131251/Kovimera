"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Mistake } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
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
  timeAgo,
} from "@/components/ui";

type Filter = "todo" | "mastered" | "all";

export default function NotebookPage() {
  const [mistakes, setMistakes] = useState<Mistake[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("todo");
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    api
      .mistakes()
      .then((list) => {
        setMistakes(list);
        setError("");
      })
      .catch((e: unknown) => {
        setMistakes([]);
        setError(e instanceof ApiError ? e.message : "Could not load your notebook.");
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      todo: (mistakes || []).filter((m) => !m.mastered).length,
      mastered: (mistakes || []).filter((m) => m.mastered).length,
      all: (mistakes || []).length,
    }),
    [mistakes],
  );
  const visible = (mistakes || []).filter((m) =>
    filter === "all" ? true : filter === "mastered" ? m.mastered : !m.mastered,
  );

  function patch(id: string, change: Partial<Mistake> | null) {
    setMistakes((prev) =>
      prev
        ? change === null
          ? prev.filter((m) => m.id !== id)
          : prev.map((m) => (m.id === id ? { ...m, ...change } : m))
        : prev,
    );
  }

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <PageHeader
          title="Mistake Notebook"
          subtitle="Every wrong answer, saved — retry them until they become your strength."
          action={
            <button onClick={() => setAdding((v) => !v)} className={`${primaryBtn} shrink-0`} aria-expanded={adding}>
              <Icon name="plus" size={17} /> Add note
            </button>
          }
        />

        {mistakes !== null && !error && counts.all > 0 && (
          <div className="mt-4 flex gap-2">
            <div className="flex-1 rounded-[18px] border border-line bg-card px-4 py-3 text-center">
              <p className="text-[24px] font-extrabold leading-none text-gold">{counts.todo}</p>
              <p className="mt-1 text-[10.5px] font-extrabold uppercase tracking-wider text-faint">To master</p>
            </div>
            <div className="flex-1 rounded-[18px] border border-line bg-card px-4 py-3 text-center">
              <p className="text-[24px] font-extrabold leading-none text-teal">{counts.mastered}</p>
              <p className="mt-1 text-[10.5px] font-extrabold uppercase tracking-wider text-faint">Mastered</p>
            </div>
          </div>
        )}

        {adding && (
          <AddNoteForm
            onCancel={() => setAdding(false)}
            onAdded={(m) => {
              setMistakes((prev) => [m, ...(prev || [])]);
              setAdding(false);
              setFilter("todo");
            }}
          />
        )}

        <div className="mt-5 flex gap-2" role="tablist" aria-label="Notebook filter">
          {(
            [
              ["todo", `To master (${counts.todo})`],
              ["mastered", `Mastered (${counts.mastered})`],
              ["all", `All (${counts.all})`],
            ] as [Filter, string][]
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

        <div className="mt-4">
          {mistakes === null ? (
            <Loading label="Opening your notebook…" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => { setMistakes(null); load(); }} />
          ) : visible.length === 0 ? (
            <EmptyState
              title={
                filter === "mastered"
                  ? "Nothing mastered yet"
                  : filter === "todo" && counts.all > 0
                    ? "All mastered — amazing! 🎉"
                    : "Your notebook is empty"
              }
              body={
                filter === "todo" && counts.all > 0
                  ? "Every mistake is now a strength. New ones from lesson quizzes will land here."
                  : "When a lesson quiz answer goes wrong, it is saved here automatically so you can retry it."
              }
              action={
                <div className="flex flex-wrap justify-center gap-2.5">
                  <Link href="/learn" className={primaryBtn}>
                    Go to a lesson <Icon name="arrowRight" size={16} />
                  </Link>
                  <button onClick={() => setAdding(true)} className={ghostBtn}>
                    <Icon name="plus" size={16} /> Add a note manually
                  </button>
                </div>
              }
            />
          ) : (
            <div className="space-y-3.5">
              {visible.map((mistake) => (
                <MistakeCard key={mistake.id} mistake={mistake} onPatch={patch} />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function MistakeCard({
  mistake,
  onPatch,
}: {
  mistake: Mistake;
  onPatch: (id: string, change: Partial<Mistake> | null) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  async function toggleMastered() {
    if (busy) return;
    setBusy(true);
    setError("");
    const next = !mistake.mastered;
    onPatch(mistake.id, { mastered: next });
    try {
      await api.setMistakeMastered(mistake.id, next);
    } catch (e) {
      onPatch(mistake.id, { mastered: !next });
      setError(e instanceof ApiError ? e.message : "Could not update. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.deleteMistake(mistake.id);
      onPatch(mistake.id, null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete. Try again.");
      setBusy(false);
    }
  }

  return (
    <article
      className={`rounded-[20px] border bg-card p-5 ${mistake.mastered ? "border-teal/40" : "border-line"}`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {mistake.conceptTitle &&
          (mistake.conceptSlug ? (
            <Link
              href={`/lesson/${mistake.conceptSlug}`}
              className="inline-flex items-center gap-1 rounded-full bg-teal/15 px-2.5 py-1 text-[11.5px] font-bold text-teal active:scale-95"
            >
              {mistake.conceptTitle}
            </Link>
          ) : (
            <Chip>{mistake.conceptTitle}</Chip>
          ))}
        {mistake.manual && <Chip tone="grey">My note</Chip>}
        {mistake.mastered && <Chip tone="gold">Mastered ✓</Chip>}
        {mistake.createdAt && (
          <span className="ml-auto text-[11.5px] font-bold text-faint">{timeAgo(mistake.createdAt)} ago</span>
        )}
      </div>

      <h2 className="mt-2.5 text-[15.5px] font-extrabold leading-snug">{mistake.question}</h2>

      {mistake.chosen && (
        <p className="mt-2 rounded-2xl border border-rose/35 bg-rose/10 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#ffe4e6]">
          <b>Your answer:</b> {mistake.chosen}
        </p>
      )}

      {revealed ? (
        <div className="pop-in mt-2.5 rounded-2xl border border-mint/40 bg-mint/10 px-3.5 py-3 text-[13.5px] leading-relaxed text-[#d1fae5]" role="status">
          <b>Correct answer:</b> {mistake.correctAnswer}
          {mistake.explanation && <p className="mt-1">{mistake.explanation}</p>}
        </div>
      ) : (
        <button
          onClick={() => setRevealed(true)}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal/40 bg-teal/10 px-4 py-2.5 text-sm font-extrabold text-teal transition active:scale-95"
        >
          <Icon name="eye" size={17} /> Retry in your head, then reveal
        </button>
      )}

      {error && (
        <p className="mt-3 rounded-2xl border border-rose/40 bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
        <button
          onClick={toggleMastered}
          disabled={busy}
          aria-pressed={mistake.mastered}
          className={
            mistake.mastered
              ? "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line-2 px-4 py-2 text-[13px] font-extrabold text-muted transition active:scale-95 disabled:opacity-60"
              : "inline-flex min-h-10 items-center gap-1.5 rounded-full bg-gradient-to-br from-teal to-teal-dark px-4 py-2 text-[13px] font-extrabold text-[#03211c] transition active:scale-95 disabled:opacity-60"
          }
        >
          <Icon name="check" size={15} />
          {mistake.mastered ? "Move back to practice" : "I have mastered this"}
        </button>
        <span className="ml-auto">
          {confirmDelete ? (
            <span className="inline-flex items-center gap-2">
              <span className="text-[12.5px] font-bold text-muted">Delete this note?</span>
              <button
                onClick={remove}
                disabled={busy}
                className="min-h-10 rounded-full bg-rose px-3.5 py-2 text-[13px] font-extrabold text-white transition active:scale-95 disabled:opacity-60"
              >
                Delete
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="min-h-10 rounded-full border border-line-2 px-3.5 py-2 text-[13px] font-extrabold text-muted transition active:scale-95"
              >
                Keep
              </button>
            </span>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete this note"
              className="grid h-10 w-10 place-items-center rounded-full text-faint transition hover:text-rose active:scale-90"
            >
              <Icon name="trash" size={18} />
            </button>
          )}
        </span>
      </div>
    </article>
  );
}

function AddNoteForm({
  onCancel,
  onAdded,
}: {
  onCancel: () => void;
  onAdded: (m: Mistake) => void;
}) {
  const [question, setQuestion] = useState("");
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [explanation, setExplanation] = useState("");
  const [conceptTitle, setConceptTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (question.trim().length < 3) {
      setError("Write the question or the thing you keep forgetting.");
      return;
    }
    if (!correctAnswer.trim()) {
      setError("Add the correct answer so future-you can check.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      onAdded(
        await api.addMistake({
          question: question.trim(),
          correctAnswer: correctAnswer.trim(),
          explanation: explanation.trim() || undefined,
          conceptTitle: conceptTitle.trim() || undefined,
          manual: true,
        }),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save the note.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="pop-in mt-4 rounded-[20px] border border-teal/40 bg-card p-5">
      <SectionLabel>Add your own note</SectionLabel>
      <label className="mt-3 block text-sm font-bold" htmlFor="note-q">Question / thing to remember</label>
      <textarea
        id="note-q"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        maxLength={300}
        rows={2}
        autoFocus
        placeholder="What does `===` check that `==` doesn't?"
        className={`${inputClass} mt-1.5 resize-none py-3 leading-relaxed`}
      />
      <label className="mt-4 block text-sm font-bold" htmlFor="note-a">Correct answer</label>
      <input
        id="note-a"
        value={correctAnswer}
        onChange={(e) => setCorrectAnswer(e.target.value)}
        maxLength={300}
        placeholder="Value and type, without conversion"
        className={`${inputClass} mt-1.5`}
      />
      <label className="mt-4 block text-sm font-bold" htmlFor="note-why">
        Why? <span className="font-semibold text-faint">(optional)</span>
      </label>
      <input
        id="note-why"
        value={explanation}
        onChange={(e) => setExplanation(e.target.value)}
        maxLength={300}
        placeholder="== converts types first, which hides bugs"
        className={`${inputClass} mt-1.5`}
      />
      <label className="mt-4 block text-sm font-bold" htmlFor="note-concept">
        Topic <span className="font-semibold text-faint">(optional)</span>
      </label>
      <input
        id="note-concept"
        value={conceptTitle}
        onChange={(e) => setConceptTitle(e.target.value)}
        maxLength={80}
        placeholder="JavaScript basics"
        className={`${inputClass} mt-1.5`}
      />
      {error && (
        <p className="mt-3 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-2.5">
        <button type="button" onClick={onCancel} className={ghostBtn}>
          Cancel
        </button>
        <button type="submit" disabled={busy} className={`${primaryBtn} flex-1`}>
          {busy ? "Saving…" : "Save to notebook"}
        </button>
      </div>
    </form>
  );
}
