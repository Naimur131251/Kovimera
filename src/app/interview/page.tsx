"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  errorMessage,
  phase3,
  type InterviewAnswerResult,
  type InterviewHistory,
  type InterviewMeta,
  type InterviewSession,
  type WeakTopic,
} from "@/lib/phase3";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import {
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  ProgressBar,
  SectionLabel,
  ghostBtn,
  inputClass,
  primaryBtn,
} from "@/components/ui";

const countOptions = [3, 5, 8, 10];

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function InterviewPage() {
  const [meta, setMeta] = useState<InterviewMeta | null>(null);
  const [history, setHistory] = useState<InterviewHistory | null>(null);
  const [error, setError] = useState("");

  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("");
  const [count, setCount] = useState(5);
  const [starting, setStarting] = useState(false);

  const [session, setSession] = useState<InterviewSession | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [selfRating, setSelfRating] = useState(0);
  const [result, setResult] = useState<InterviewAnswerResult | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const timerRef = useRef<number | null>(null);

  const loadMeta = useCallback(() => {
    phase3
      .interviewMeta()
      .then((m) => {
        setError("");
        setMeta(m);
        setTopic((prev) => prev || m.topics[0] || "");
        setLevel((prev) => prev || m.levels[0] || "");
      })
      .catch((e: unknown) => {
        setMeta({ topics: [], levels: [], totalQuestions: 0, topicCounts: {}, topicLevelCounts: {} });
        setError(errorMessage(e, "Could not load interview practice. Please try again."));
      });
    phase3
      .interviewHistory()
      .then(setHistory)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  // How many questions exist for the chosen topic (and level, when the
  // server reports per-level counts). Undefined = server did not say.
  const availableCount: number | undefined = !meta
    ? undefined
    : (meta.topicLevelCounts[`${topic}|${level}`] ??
      meta.topicCounts[topic] ??
      (/^mixed$/i.test(topic) && meta.totalQuestions > 0 ? meta.totalQuestions : undefined));

  // Keep the chosen count exact: never ask for more questions than exist.
  const effectiveCount =
    availableCount === undefined || availableCount <= 0 || count <= availableCount
      ? count
      : (countOptions.filter((c) => c <= availableCount).at(-1) ?? availableCount);

  // Per-question timer counts up while you write (pauses on the model answer).
  useEffect(() => {
    if (!session || result || session.status === "completed") return;
    timerRef.current = window.setInterval(() => {
      setSeconds((s) => s + 1);
      setTotalSeconds((s) => s + 1);
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [session, result, index]);

  const question = session?.questions[index];
  const finished =
    session !== null &&
    (session.status === "completed" || (result !== null && result.status === "completed"));

  async function start() {
    if (starting) return;
    if (availableCount !== undefined && availableCount === 0) {
      setSessionError(
        availableCount === 0
          ? "No questions are available for this topic and level yet — pick another combination."
          : `Only ${availableCount} questions are available for this topic.`,
      );
      return;
    }
    setStarting(true);
    setSessionError("");
    try {
      const created = await phase3.startInterview({
        topic: topic || "Mixed",
        level: level || "Beginner",
        count: effectiveCount,
      });
      setSession(created);
      setIndex(0);
      setAnswer("");
      setSelfRating(0);
      setResult(null);
      setSeconds(0);
      setTotalSeconds(0);
    } catch (e) {
      setSessionError(errorMessage(e, "Could not start your interview. Try again."));
    } finally {
      setStarting(false);
    }
  }

  async function submitAnswer() {
    if (!session || !question || submitting) return;
    if (!answer.trim()) {
      setSessionError("Write your answer first — even a rough attempt teaches you more than a blank.");
      return;
    }
    if (selfRating < 1) {
      setSessionError("Rate your own answer from 1 to 5 before seeing the model answer.");
      return;
    }
    setSubmitting(true);
    setSessionError("");
    try {
      const res = await phase3.answerInterview(session.id, {
        questionId: question.id,
        answer: answer.trim(),
        selfRating,
      });
      setResult(res);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: res.status,
              score: res.score,
              answeredCount: res.answeredCount,
              totalCount: res.totalCount,
              weakTopics: res.weakTopics,
              questions: prev.questions.map((q, i) =>
                i === index ? { ...q, answered: true } : q,
              ),
            }
          : prev,
      );
      if (res.status === "completed") {
        phase3.interviewHistory().then(setHistory).catch(() => undefined);
      }
    } catch (e) {
      setSessionError(errorMessage(e, "Could not submit your answer. Try again."));
    } finally {
      setSubmitting(false);
    }
  }

  function next() {
    setResult(null);
    setAnswer("");
    setSelfRating(0);
    setSeconds(0);
    setSessionError("");
    setIndex((i) => i + 1);
  }

  function reset() {
    setSession(null);
    setResult(null);
    setIndex(0);
    setAnswer("");
    setSelfRating(0);
    setSeconds(0);
    setTotalSeconds(0);
    setSessionError("");
    loadMeta();
  }

  const totalCount = session?.totalCount || session?.questions.length || 0;
  const answeredCount = result?.answeredCount ?? session?.answeredCount ?? index;

  return (
    <AppShell wide>
      <MobileTopBar />
      <div className="fade-up">
        <header>
          <h1 className="text-[25px] font-extrabold tracking-tight">Interview Practice</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            Answer out loud in your head, rate yourself honestly, then compare with the model answer.
          </p>
        </header>

        {meta === null ? (
          <Loading label="Loading interview practice…" />
        ) : error && !session ? (
          <div className="mt-5">
            <ErrorState message={error} onRetry={() => { setError(""); loadMeta(); }} />
          </div>
        ) : !session ? (
          <>
            <section className="mt-5 rounded-[22px] border border-line bg-card p-5" aria-label="Interview setup">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-extrabold">Set up your mock interview</h2>
                {meta.totalQuestions > 0 && (
                  <Chip tone="grey">{meta.totalQuestions.toLocaleString()} questions in the bank</Chip>
                )}
              </div>

              <div className="mt-5 space-y-5">
                <div>
                  <SectionLabel>Topic</SectionLabel>
                  {meta.topics.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {meta.topics.map((t) => (
                        <button
                          key={t}
                          onClick={() => setTopic(t)}
                          aria-pressed={topic === t}
                          className={`min-h-10 rounded-full border px-4 py-2 text-[13.5px] font-bold transition active:scale-95 ${
                            topic === t
                              ? "border-teal bg-teal text-[#03211c]"
                              : "border-line bg-navy/50 text-muted hover:text-ink"
                          }`}
                        >
                          {t}
                          {meta.topicCounts[t] !== undefined && (
                            <span className="ml-1.5 opacity-75">· {meta.topicCounts[t]}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <input
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g. JavaScript"
                      className={`${inputClass} mt-2`}
                      aria-label="Interview topic"
                    />
                  )}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <SectionLabel>Level</SectionLabel>
                    {meta.levels.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {meta.levels.map((l) => (
                          <button
                            key={l}
                            onClick={() => setLevel(l)}
                            aria-pressed={level === l}
                            className={`min-h-10 rounded-full border px-4 py-2 text-[13.5px] font-bold transition active:scale-95 ${
                              level === l
                                ? "border-gold bg-gold text-[#2b1a00]"
                                : "border-line bg-navy/50 text-muted hover:text-ink"
                            }`}
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <input
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
                        placeholder="e.g. Beginner"
                        className={`${inputClass} mt-2`}
                        aria-label="Interview level"
                      />
                    )}
                  </div>
                  <div>
                    <SectionLabel>Questions</SectionLabel>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(availableCount !== undefined &&
                      availableCount > 0 &&
                      availableCount <= 10 &&
                      !countOptions.includes(availableCount)
                        ? [...countOptions, availableCount].sort((a, b) => a - b)
                        : countOptions
                      ).map((c) => {
                        const exceeds = availableCount !== undefined && c > availableCount;
                        return (
                          <button
                            key={c}
                            onClick={() => setCount(c)}
                            disabled={exceeds}
                            aria-pressed={effectiveCount === c}
                            aria-label={
                              exceeds
                                ? `${c} questions (only ${availableCount} available)`
                                : `${c} questions`
                            }
                            title={exceeds ? `Only ${availableCount} available for this topic` : undefined}
                            className={`min-h-10 min-w-12 rounded-full border px-4 py-2 text-[13.5px] font-extrabold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                              effectiveCount === c && !exceeds
                                ? "border-teal bg-teal text-[#03211c]"
                                : "border-line bg-navy/50 text-muted hover:text-ink"
                            }`}
                          >
                            {c}
                          </button>
                        );
                      })}
                    </div>
                    {availableCount !== undefined && (
                      <p className="mt-2 text-[12.5px] font-semibold text-faint" role="status">
                        {availableCount === 0
                          ? `No questions available for ${topic || "this topic"}${level ? ` · ${level}` : ""} yet — pick another topic or level.`
                          : `${availableCount} question${availableCount === 1 ? "" : "s"} available for ${topic || "this topic"}${level ? ` · ${level}` : ""}. You will get exactly the number you choose.`}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {sessionError && (
                <p className="mt-4 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
                  {sessionError}
                </p>
              )}
              <button
                onClick={start}
                disabled={
                  starting ||
                  (availableCount !== undefined && availableCount === 0)
                }
                className={`${primaryBtn} mt-6 w-full sm:w-auto`}
              >
                <Icon name="briefcase" size={18} />
                {starting
                  ? "Preparing questions…"
                  : `Start interview · ${effectiveCount} question${effectiveCount === 1 ? "" : "s"}`}
              </button>
              <p className="mt-3 text-[12.5px] leading-relaxed text-faint">
                A timer runs per question so you feel real interview pace. No pressure — it never cuts you off.
              </p>
            </section>

            {history && (
              <section className="mt-7" aria-label="Interview history">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16.5px] font-extrabold">Your practice history</h2>
                  {history.totalAnswered > 0 && (
                    <Chip>{history.totalAnswered} answered</Chip>
                  )}
                  {history.avgRating !== undefined && history.totalAnswered > 0 && (
                    <Chip tone="gold">Avg self-rating {history.avgRating.toFixed(1)}/5</Chip>
                  )}
                </div>

                {history.weakTopics.length > 0 && (
                  <div className="mt-3 rounded-[20px] border border-gold/35 bg-gold/5 p-4">
                    <p className="text-[13px] font-extrabold uppercase tracking-wide text-gold">
                      Focus next
                    </p>
                    <WeakTopicLinks topics={history.weakTopics} />
                  </div>
                )}

                {history.sessions.length === 0 ? (
                  <div className="mt-3">
                    <EmptyState
                      title="No interviews yet"
                      body="Your first mock interview takes five minutes — and every answer makes the real one easier."
                    />
                  </div>
                ) : (
                  <div className="mt-3 overflow-hidden rounded-[20px] border border-line bg-card">
                    {history.sessions.map((past) => (
                      <div
                        key={past.id}
                        className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3.5 last:border-b-0"
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-teal/15 text-teal">
                          <Icon name="briefcase" size={19} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px] font-extrabold">
                            {past.topic || "Mixed topics"}
                            {past.level ? ` · ${past.level}` : ""}
                          </p>
                          <p className="text-[12.5px] font-semibold text-faint">
                            {past.status === "completed" ? "Completed" : "In progress"}
                            {past.totalCount
                              ? ` · ${past.answeredCount ?? 0}/${past.totalCount} answered`
                              : ""}
                            {past.createdAt
                              ? ` · ${new Date(past.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                              : ""}
                          </p>
                        </div>
                        {past.score !== undefined && (
                          <span className="text-[15px] font-extrabold text-teal">{past.score}%</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        ) : finished && !question ? (
          <FinalScore
            session={session}
            totalSeconds={totalSeconds}
            weakTopics={result?.weakTopics || session.weakTopics}
            onReset={reset}
          />
        ) : question ? (
          <section className="mt-5" aria-label="Interview session">
            <div className="flex flex-wrap items-center gap-2">
              <Chip>{session.topic || "Interview"}</Chip>
              {session.level && <Chip tone="gold">{session.level}</Chip>}
              <span className="ml-auto inline-flex items-center gap-3 text-[13px] font-extrabold text-muted">
                <span className="inline-flex items-center gap-1.5" aria-label="Time on this question">
                  <Icon name="clock" size={16} className={seconds >= 120 ? "text-gold" : "text-teal"} />
                  {formatClock(seconds)}
                </span>
                <span>
                  Question {Math.min(index + 1, totalCount)} of {totalCount}
                </span>
              </span>
            </div>
            <div className="mt-3">
              <ProgressBar percent={totalCount ? (answeredCount / totalCount) * 100 : 0} />
            </div>

            <article className="mt-4 rounded-[22px] border border-line bg-card p-5">
              <div className="flex flex-wrap gap-2">
                {question.topic && <Chip tone="grey">{question.topic}</Chip>}
                {question.level && <Chip tone="grey">{question.level}</Chip>}
                {question.conceptSlug && (
                  <Link href={`/lesson/${question.conceptSlug}`}>
                    <Chip>Revise: {question.conceptSlug} →</Chip>
                  </Link>
                )}
              </div>
              <h2 className="mt-3 text-[20px] font-extrabold leading-snug">{question.question}</h2>

              {!result ? (
                <>
                  <label className="mt-5 block">
                    <span className="mb-1.5 block text-[13px] font-extrabold">Your answer</span>
                    <textarea
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder="Explain it like you would to an interviewer — definition, how it works, one example…"
                      rows={7}
                      className={`${inputClass} py-3 leading-relaxed`}
                    />
                  </label>

                  <div className="mt-5">
                    <SectionLabel>How strong was your answer?</SectionLabel>
                    <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Self rating">
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <button
                          key={rating}
                          role="radio"
                          aria-checked={selfRating === rating}
                          onClick={() => setSelfRating(rating)}
                          className={`min-h-12 min-w-12 rounded-2xl border px-3 text-[16px] font-extrabold transition active:scale-95 ${
                            selfRating === rating
                              ? "border-gold bg-gold text-[#2b1a00]"
                              : "border-line-2 bg-navy/50 text-muted hover:text-ink"
                          }`}
                        >
                          {rating}
                        </button>
                      ))}
                      <span className="self-center text-[12.5px] font-semibold text-faint">
                        1 = guessing · 5 = interview-ready
                      </span>
                    </div>
                  </div>

                  {sessionError && (
                    <p className="mt-4 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
                      {sessionError}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap gap-2.5">
                    <button onClick={submitAnswer} disabled={submitting} className={primaryBtn}>
                      <Icon name="check" size={18} />
                      {submitting ? "Checking…" : "Submit & see model answer"}
                    </button>
                    <button onClick={reset} className={ghostBtn}>
                      Quit session
                    </button>
                  </div>
                </>
              ) : (
                <div className="pop-in mt-5">
                  <div className="rounded-2xl border border-teal/40 bg-teal/5 p-4">
                    <p className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wide text-teal">
                      <Icon name="spark" size={15} /> Model answer
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-[14.5px] leading-relaxed text-[#e6eefb]">
                      {result.modelAnswer || "Compare your answer with the key points below."}
                    </p>
                  </div>

                  {result.keyPoints.length > 0 && (
                    <div className="mt-4">
                      <SectionLabel>Key points interviewers listen for</SectionLabel>
                      <ul className="mt-2 space-y-2">
                        {result.keyPoints.map((point, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-[#e2ecfa]">
                            <span className="mt-0.5 grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-teal text-[#03211c]">
                              <Icon name="check" size={12} className="[stroke-width:3.4]" />
                            </span>
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="mt-4 text-[13px] font-semibold text-muted">
                    You rated yourself {selfRating}/5 · {answeredCount} of {totalCount} answered
                    {result.score !== undefined ? ` · running score ${result.score}%` : ""}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2.5">
                    {finished || index + 1 >= session.questions.length ? (
                      <button onClick={() => setIndex(session.questions.length)} className={primaryBtn}>
                        <Icon name="trophy" size={18} /> See final score
                      </button>
                    ) : (
                      <button onClick={next} className={primaryBtn}>
                        Next question <Icon name="arrowRight" size={17} />
                      </button>
                    )}
                    <button onClick={reset} className={ghostBtn}>
                      End session
                    </button>
                  </div>
                </div>
              )}
            </article>
          </section>
        ) : (
          <FinalScore
            session={session}
            totalSeconds={totalSeconds}
            weakTopics={result?.weakTopics || session.weakTopics}
            onReset={reset}
          />
        )}
      </div>
    </AppShell>
  );
}

function WeakTopicLinks({ topics }: { topics: WeakTopic[] }) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {topics.map((topic, i) =>
        topic.conceptSlug ? (
          <Link
            key={`${topic.label}-${i}`}
            href={`/lesson/${topic.conceptSlug}`}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-gold/45 bg-gold/10 px-3.5 py-2 text-[13px] font-extrabold text-gold transition active:scale-95"
          >
            <Icon name="book" size={15} /> {topic.label} →
          </Link>
        ) : (
          <Chip key={`${topic.label}-${i}`} tone="gold">
            {topic.label}
          </Chip>
        ),
      )}
    </div>
  );
}

function FinalScore({
  session,
  totalSeconds,
  weakTopics,
  onReset,
}: {
  session: InterviewSession;
  totalSeconds: number;
  weakTopics: WeakTopic[];
  onReset: () => void;
}) {
  const score = session.score;
  return (
    <section className="pop-in mt-5 rounded-[24px] border border-gold/40 bg-card p-6 text-center" aria-label="Interview result">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-[#fcd34d] to-gold-dark text-[#2b1a00]">
        <Icon name="trophy" size={32} />
      </span>
      <h2 className="mt-4 text-[24px] font-extrabold tracking-tight">Interview complete!</h2>
      <p className="mt-1.5 text-[14px] text-muted">
        {session.topic || "Mixed topics"}
        {session.level ? ` · ${session.level}` : ""} · {session.answeredCount ?? session.questions.length}/
        {session.totalCount || session.questions.length} answered
        {totalSeconds > 0 ? ` · ${formatClock(totalSeconds)} total` : ""}
      </p>
      {score !== undefined && (
        <p className="mt-5 text-[52px] font-extrabold leading-none text-teal">
          {score}
          <span className="text-[26px]">%</span>
        </p>
      )}
      <p className="mx-auto mt-3 max-w-md text-[14px] leading-relaxed text-muted">
        {score === undefined
          ? "Every practiced answer makes the real interview calmer. Keep the streak going."
          : score >= 80
            ? "Strong answers — you sound interview-ready on this topic. Try the next level."
            : score >= 50
              ? "Solid base. Revise the focus topics below and run it again — you will feel the jump."
              : "Great start — now you know exactly what to revise. That is the whole point of practice."}
      </p>

      {weakTopics.length > 0 && (
        <div className="mx-auto mt-6 max-w-md rounded-2xl border border-gold/35 bg-gold/5 p-4 text-left">
          <p className="text-[13px] font-extrabold uppercase tracking-wide text-gold">
            Revise these next
          </p>
          <WeakTopicLinks topics={weakTopics} />
        </div>
      )}

      <div className="mt-7 flex flex-wrap justify-center gap-2.5">
        <button onClick={onReset} className={primaryBtn}>
          <Icon name="refresh" size={17} /> Practice again
        </button>
        <Link href="/assessments" className={ghostBtn}>
          <Icon name="award" size={17} /> Prove it with an assessment
        </Link>
      </div>
    </section>
  );
}
