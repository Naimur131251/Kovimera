"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Lesson } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell } from "@/components/shell";
import { Chip, ErrorState, Loading, ProgressBar } from "@/components/ui";

export default function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [revealed, setRevealed] = useState<boolean[]>([]);
  const [copied, setCopied] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState("");
  const [result, setResult] = useState<{ xpEarned: number; score?: number; nextSlug?: string; nextTitle?: string } | null>(null);
  const [savedMistakes, setSavedMistakes] = useState<Set<number>>(new Set());
  const mistakeSent = useRef<Set<number>>(new Set());

  const load = useCallback(() => {
    api
      .lesson(slug)
      .then((data) => {
        setLesson(data);
        setAnswers(data.quiz.map(() => null));
        setRevealed(data.quiz.map(() => false));
      })
      .catch((e: unknown) =>
        setError(e instanceof ApiError ? e.message : "Could not load this lesson. Please try again."),
      );
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const allAnswered = useMemo(
    () => lesson !== null && (lesson.quiz.length === 0 || answers.every((a) => a !== null)),
    [lesson, answers],
  );

  const localScore = useMemo(() => {
    if (!lesson || lesson.quiz.length === 0) return undefined;
    const gradable = lesson.quiz.filter((q) => q.correctIndex !== undefined);
    if (!gradable.length) return undefined;
    const correct = lesson.quiz.filter(
      (q, i) => q.correctIndex !== undefined && answers[i] === q.correctIndex,
    ).length;
    return Math.round((correct / gradable.length) * 100);
  }, [lesson, answers]);

  function choose(qIndex: number, optionIndex: number) {
    if (result) return;
    const next = [...answers];
    next[qIndex] = optionIndex;
    setAnswers(next);
    const nextRevealed = [...revealed];
    nextRevealed[qIndex] = true;
    setRevealed(nextRevealed);

    // Wrong answer -> save to the Mistake Notebook (once per question).
    const q = lesson?.quiz[qIndex];
    if (
      lesson &&
      q &&
      q.correctIndex !== undefined &&
      optionIndex !== q.correctIndex &&
      !mistakeSent.current.has(qIndex)
    ) {
      mistakeSent.current.add(qIndex);
      api
        .addMistake({
          conceptSlug: lesson.slug,
          conceptTitle: lesson.title,
          question: q.question,
          chosen: q.options[optionIndex],
          correctAnswer: q.options[q.correctIndex],
          explanation: q.explain,
        })
        .then(() => setSavedMistakes((prev) => new Set(prev).add(qIndex)))
        .catch(() => mistakeSent.current.delete(qIndex));
    }
  }

  async function complete() {
    if (!lesson || completing) return;
    setCompleting(true);
    setCompleteError("");
    try {
      const res = await api.completeLesson(
        lesson.slug,
        answers.map((a) => a ?? -1),
        localScore,
        lesson.xp,
        lesson.completed,
      );
      if (res.queued) {
        setCompleteError(
          "You are offline — this lesson is saved on your device and will sync automatically when you are back online. Your XP will be added then.",
        );
      }
      setResult({
        xpEarned: res.queued ? 0 : res.xpEarned || lesson.xp,
        score: res.score ?? localScore,
        nextSlug: res.nextLesson?.slug || lesson.nextLesson?.slug,
        nextTitle: res.nextLesson?.title || lesson.nextLesson?.title,
      });
    } catch (e) {
      setCompleteError(
        e instanceof ApiError ? e.message : "Could not save your progress. Please try again.",
      );
    } finally {
      setCompleting(false);
    }
  }

  async function copyCode() {
    if (!lesson?.code) return;
    try {
      await navigator.clipboard.writeText(lesson.code.source);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const progressPercent = result
    ? 100
    : lesson?.position && lesson?.totalInLevel
      ? Math.round(((lesson.position - 1) / lesson.totalInLevel) * 100) + (allAnswered ? 10 : 0)
      : allAnswered
        ? 90
        : 55;

  return (
    <AppShell>
      <div className="fade-up">
        <div className="flex items-center gap-3">
          <Link
            href="/learn"
            aria-label="Back to concept map"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-card active:scale-95"
          >
            <Icon name="back" size={20} />
          </Link>
          <div className="flex-1">
            <ProgressBar percent={Math.min(100, progressPercent)} />
          </div>
          <span className="whitespace-nowrap text-[12.5px] font-extrabold text-muted">
            {result
              ? "Proven ✓"
              : lesson?.position && lesson?.totalInLevel
                ? `Lesson ${lesson.position} of ${lesson.totalInLevel}`
                : lesson
                  ? `Level ${lesson.level}`
                  : ""}
          </span>
        </div>

        {lesson === null && !error ? (
          <Loading label="Loading lesson…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState message={error} onRetry={() => { setError(""); setLesson(null); setResult(null); load(); }} />
            <p className="mt-4 text-center">
              <Link href="/learn" className="text-sm font-extrabold text-teal">
                ← Back to your path
              </Link>
            </p>
          </div>
        ) : lesson ? (
          <>
            <div className="mt-5">
              <Chip tone="gold">
                LEVEL {lesson.level}
                {lesson.levelTitle ? ` · ${lesson.levelTitle.toUpperCase()}` : ""}
              </Chip>
              <h1 className="mt-3 text-[27px] font-extrabold leading-tight tracking-tight">{lesson.title}</h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] font-bold text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="clock" size={16} /> {lesson.minutes} min read
                </span>
                <span className="inline-flex items-center gap-1.5 text-gold">
                  <Icon name="zap" size={16} /> +{lesson.xp} XP
                </span>
                <Chip>Concept + Quiz</Chip>
                {lesson.completed && !result && <Chip tone="gold">Already proven ✓</Chip>}
              </div>
            </div>

            {/* AI mentor for this concept */}
            <Link
              href={`/mentor?concept=${lesson.slug}`}
              className="mt-5 flex items-center gap-3.5 rounded-[20px] border border-teal/35 bg-card p-4 transition hover:border-teal/60 active:scale-[0.99]"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-gradient-to-br from-teal to-teal-dark text-[#03211c]">
                <Icon name="bot" size={23} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-extrabold">Stuck on this concept?</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted">
                  Ask your AI mentor — hints first, so it really sticks.
                </span>
              </span>
              <Icon name="chevron" size={19} className="shrink-0 text-faint" />
            </Link>

            {/* Flow diagram */}
            {lesson.flow && lesson.flow.boxes.length > 0 && (
              <figure
                className="mt-5 rounded-[20px] border border-line-2 p-4 sm:p-5"
                style={{ background: "linear-gradient(150deg,#0d2a52,#0a3330)" }}
                aria-label={lesson.flow.caption || "Concept flow diagram"}
              >
                <div className="flex items-center justify-between gap-1.5">
                  {lesson.flow.boxes.map((box, i) => (
                    <span key={i} className="contents">
                      {i > 0 && (
                        <span className="flex shrink-0 flex-col items-center gap-0.5 text-teal">
                          {lesson.flow!.arrows[i - 1] && (
                            <span className="text-[9px] font-extrabold tracking-wider text-muted">
                              {lesson.flow!.arrows[i - 1]}
                            </span>
                          )}
                          <Icon name="arrowRight" size={17} />
                        </span>
                      )}
                      <span
                        className={`min-w-0 flex-1 rounded-2xl border bg-navy/70 px-2 py-3 text-center text-xs font-extrabold leading-tight ${
                          box.accent ? "border-gold/60 text-gold" : "border-line-2"
                        }`}
                      >
                        {box.title}
                        {box.sub && (
                          <span className="mt-1 block text-[10.5px] font-bold text-muted">{box.sub}</span>
                        )}
                      </span>
                    </span>
                  ))}
                </div>
                {lesson.flow.caption && (
                  <figcaption className="mt-3.5 text-center text-[13px] leading-relaxed text-[#cfe0f4]">
                    {lesson.flow.caption}
                  </figcaption>
                )}
              </figure>
            )}

            {/* Sections: What / Why / How (+ When / Where / Which / What-if) */}
            {lesson.sections.map((section, i) => (
              <section key={section.key} className="mt-6">
                <h2 className="flex items-center gap-2.5 text-[16.5px] font-extrabold">
                  <span className="grid h-[27px] w-[27px] shrink-0 place-items-center rounded-[9px] bg-teal/15 text-[13px] font-extrabold text-teal">
                    {i + 1}
                  </span>
                  {section.title}
                </h2>
                {section.body.split(/\n{2,}/).map((para, j) => (
                  <p key={j} className="mt-2.5 whitespace-pre-wrap text-[14.5px] leading-[1.65] text-[#d7e4f5]">
                    {para}
                  </p>
                ))}
                {i === 1 && lesson.analogy && (
                  <div className="mt-4 rounded-2xl border border-gold/35 bg-gold/10 p-4 text-sm leading-relaxed text-[#fdeec9]">
                    <b className="text-gold">Think of it like this</b>
                    <p className="mt-1 whitespace-pre-wrap">{lesson.analogy}</p>
                  </div>
                )}
              </section>
            ))}
            {lesson.sections.length <= 1 && lesson.analogy && (
              <div className="mt-5 rounded-2xl border border-gold/35 bg-gold/10 p-4 text-sm leading-relaxed text-[#fdeec9]">
                <b className="text-gold">Think of it like this</b>
                <p className="mt-1 whitespace-pre-wrap">{lesson.analogy}</p>
              </div>
            )}

            {/* Code */}
            {lesson.code?.source && (
              <div className="mt-5 overflow-hidden rounded-2xl border border-line-2 bg-[#050f1f]">
                <div className="flex items-center gap-2 bg-[rgba(148,190,233,0.08)] px-3.5 py-2 text-xs font-bold text-muted">
                  <Icon name="code" size={16} />
                  {lesson.code.filename || lesson.code.language || "example"}
                  <button
                    onClick={copyCode}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12.5px] font-extrabold text-teal active:scale-95"
                  >
                    <Icon name={copied ? "check" : "copy"} size={15} />
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="overflow-x-auto p-4 font-mono text-[12.8px] leading-[1.7] text-[#dbeafe]">
                  {lesson.code.source}
                </pre>
              </div>
            )}

            {/* Quiz */}
            {lesson.quiz.length > 0 && (
              <section className="mt-6 rounded-[20px] border border-line-2 bg-card p-5" aria-label="Quick check quiz">
                <p className="text-[11px] font-extrabold tracking-[0.16em] text-gold">
                  QUICK CHECK · PROVE IT
                </p>
                {lesson.quiz.map((q, qIndex) => {
                  const picked = answers[qIndex];
                  const showFeedback = revealed[qIndex] && picked !== null && q.correctIndex !== undefined;
                  const isCorrect = showFeedback && picked === q.correctIndex;
                  return (
                    <div key={qIndex} className={qIndex > 0 ? "mt-7 border-t border-line pt-6" : "mt-2"}>
                      <h3 className="text-[16.5px] font-extrabold leading-snug">
                        {lesson.quiz.length > 1 ? `${qIndex + 1}. ` : ""}
                        {q.question}
                      </h3>
                      <div className="mt-3.5 space-y-2.5">
                        {q.options.map((option, oIndex) => {
                          const isPicked = picked === oIndex;
                          const state =
                            showFeedback && oIndex === q.correctIndex
                              ? "border-mint bg-mint/15"
                              : showFeedback && isPicked
                                ? "border-rose bg-rose/10"
                                : isPicked
                                  ? "border-teal bg-teal/10"
                                  : "border-line-2 bg-navy/60 hover:border-teal/50";
                          const letterState =
                            showFeedback && oIndex === q.correctIndex
                              ? "bg-mint text-[#052e1d]"
                              : showFeedback && isPicked
                                ? "bg-rose text-[#3b0712]"
                                : isPicked
                                  ? "bg-teal text-[#03211c]"
                                  : "bg-[rgba(148,190,233,0.14)] text-muted";
                          return (
                            <button
                              key={oIndex}
                              onClick={() => choose(qIndex, oIndex)}
                              aria-pressed={isPicked}
                              className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border-[1.5px] px-4 py-3 text-left text-sm font-bold leading-snug transition active:scale-[0.99] ${state}`}
                            >
                              <span
                                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12.5px] font-extrabold ${letterState}`}
                              >
                                {showFeedback && oIndex === q.correctIndex ? (
                                  <Icon name="check" size={15} className="[stroke-width:3.2]" />
                                ) : showFeedback && isPicked ? (
                                  <Icon name="x" size={15} className="[stroke-width:3.2]" />
                                ) : (
                                  String.fromCharCode(65 + oIndex)
                                )}
                              </span>
                              {option}
                            </button>
                          );
                        })}
                      </div>
                      {showFeedback && (
                        <p
                          role="status"
                          className={`mt-3 rounded-2xl border px-4 py-3 text-[13.5px] leading-relaxed ${
                            isCorrect
                              ? "border-mint/40 bg-mint/10 text-[#d1fae5]"
                              : "border-rose/40 bg-rose/10 text-[#ffe4e6]"
                          }`}
                        >
                          <b>{isCorrect ? "Exactly right. " : "Not quite. "}</b>
                          {q.explain ||
                            (isCorrect
                              ? "You have got this concept."
                              : "Look at the highlighted answer and try the next one — learning is the point.")}
                        </p>
                      )}
                      {savedMistakes.has(qIndex) && (
                        <p role="status" className="mt-2 flex items-center gap-1.5 text-[12.5px] font-bold text-gold">
                          <Icon name="notebook" size={15} />
                          Saved to your{" "}
                          <Link href="/notebook" className="underline">
                            Mistake Notebook
                          </Link>{" "}
                          — retry it anytime.
                        </p>
                      )}
                      {revealed[qIndex] && picked !== null && q.correctIndex === undefined && (
                        <p role="status" className="mt-3 rounded-2xl border border-teal/35 bg-teal/10 px-4 py-3 text-[13.5px] text-[#d9f6f0]">
                          Answer saved — it will be checked when you complete the lesson.
                        </p>
                      )}
                    </div>
                  );
                })}
              </section>
            )}

            {/* Complete / success */}
            {result ? (
              <section
                className="mt-6 rounded-[22px] border border-teal/45 p-6 text-center"
                style={{ background: "linear-gradient(140deg,#12315e,#0b3d3a)" }}
                role="status"
              >
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-teal to-teal-dark text-[#03211c] shadow-[0_14px_30px_rgba(45,212,191,0.4)]">
                  <Icon name="check" size={32} className="[stroke-width:3]" />
                </span>
                <h2 className="mt-4 text-[22px] font-extrabold">Concept proven!</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {result.xpEarned > 0 ? (
                    <>
                      You earned <b className="text-gold">+{result.xpEarned} XP</b>
                    </>
                  ) : (
                    <>Already proven before — your best score is kept</>
                  )}
                  {result.score !== undefined && (
                    <>
                      {" "}with a score of <b className="text-teal">{result.score}%</b>
                    </>
                  )}
                  . Your streak is safe for today.
                </p>
                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                  {result.nextSlug ? (
                    <button
                      onClick={() => router.push(`/lesson/${result.nextSlug}`)}
                      className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 font-extrabold text-[#03211c] active:scale-[0.98]"
                    >
                      Next: {result.nextTitle || "Next lesson"} <Icon name="arrowRight" size={18} />
                    </button>
                  ) : (
                    <Link
                      href="/learn"
                      className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 font-extrabold text-[#03211c] active:scale-[0.98]"
                    >
                      Back to your path <Icon name="arrowRight" size={18} />
                    </Link>
                  )}
                  <Link
                    href="/create"
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line-2 bg-card px-5 py-3 font-extrabold active:scale-[0.98]"
                  >
                    Share your progress
                  </Link>
                </div>
              </section>
            ) : (
              <>
                {completeError && (
                  <p className="mt-4 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
                    {completeError}
                  </p>
                )}
                <button
                  onClick={complete}
                  disabled={!allAnswered || completing}
                  className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3.5 font-extrabold text-[#03211c] transition active:scale-[0.98] disabled:opacity-45"
                >
                  <Icon name="check" size={19} />
                  {completing
                    ? "Saving your proof…"
                    : allAnswered
                      ? `Complete lesson · Claim +${lesson.xp} XP`
                      : `Answer the quiz to complete · +${lesson.xp} XP`}
                </button>
                {lesson.nextLesson && (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-line-2 px-4 py-3.5 text-[13.5px] text-muted">
                    <Icon name="lock" size={19} className="shrink-0" />
                    <span>
                      Next up: <b className="text-ink">{lesson.nextLesson.title}</b> — unlocks when
                      you prove this concept.
                    </span>
                  </div>
                )}
              </>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
