"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  errorMessage,
  phase3,
  secondsUntil,
  type Assessment,
  type AssessmentAttempt,
  type AssessmentResult,
  type Certificate,
} from "@/lib/phase3";
import { Icon, VerifiedBadge } from "@/components/icons";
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

type Stage = "list" | "exam" | "result";

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/** Optional link: empty is fine; a non-empty value must be an http(s) URL. */
function isValidOptionalLink(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function cooldownLabel(iso: string | undefined, now: number): string {
  if (!iso) return "";
  const diff = new Date(iso).getTime() - now;
  if (Number.isNaN(diff) || diff <= 0) return "";
  const hours = Math.ceil(diff / 3600000);
  if (hours < 24) return `Retry in ${hours}h`;
  return `Retry ${new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

export default function AssessmentsPage() {
  const [stage, setStage] = useState<Stage>("list");
  const [assessments, setAssessments] = useState<Assessment[] | null>(null);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [error, setError] = useState("");
  const [startingLevel, setStartingLevel] = useState<number | null>(null);

  const [attempt, setAttempt] = useState<AssessmentAttempt | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectLiveUrl, setProjectLiveUrl] = useState("");
  const [projectGithubUrl, setProjectGithubUrl] = useState("");
  const [explain, setExplain] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [examError, setExamError] = useState("");
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [now] = useState(() => Date.now());
  const submittedRef = useRef(false);

  const load = useCallback(() => {
    phase3
      .assessments()
      .then((list) => {
        setAssessments(list);
        setError("");
      })
      .catch((e: unknown) => {
        setAssessments([]);
        setError(errorMessage(e, "Could not load assessments. Please try again."));
      });
    phase3
      .myCertificates()
      .then(setCertificates)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const answeredCount = useMemo(() => answers.filter((a) => a !== null).length, [answers]);

  const submit = useCallback(
    async (auto = false) => {
      if (!attempt || submittedRef.current) return;
      if (!auto) {
        if (answeredCount < attempt.questions.length) {
          setExamError(
            `Answer all ${attempt.questions.length} questions first — ${attempt.questions.length - answeredCount} left.`,
          );
          return;
        }
        if (!projectTitle.trim()) {
          setExamError("Add your project title — proof needs a project, not only answers.");
          return;
        }
        if (!isValidOptionalLink(projectLiveUrl) || !isValidOptionalLink(projectGithubUrl)) {
          setExamError("Enter a valid link, or leave it empty.");
          return;
        }
        if (!explain.trim()) {
          setExamError("Explain your project in your own words — that is what recruiters trust.");
          return;
        }
      }
      submittedRef.current = true;
      setSubmitting(true);
      setExamError("");
      try {
        const res = await phase3.submitAssessment(attempt.id, {
          answers: answers.map((a) => (a === null ? -1 : a)),
          questionIds: attempt.questions.map((q) => q.id),
          projectTitle: projectTitle.trim(),
          projectLiveUrl:
            isValidOptionalLink(projectLiveUrl) && projectLiveUrl.trim()
              ? projectLiveUrl.trim()
              : undefined,
          projectGithubUrl:
            isValidOptionalLink(projectGithubUrl) && projectGithubUrl.trim()
              ? projectGithubUrl.trim()
              : undefined,
          explain: explain.trim(),
        });
        setResult(res);
        setStage("result");
        load();
      } catch (e) {
        submittedRef.current = false;
        setExamError(errorMessage(e, "Could not submit your assessment. Please try again."));
      } finally {
        setSubmitting(false);
      }
    },
    [attempt, answers, answeredCount, explain, load, projectGithubUrl, projectLiveUrl, projectTitle],
  );

  // Exam countdown; auto-submit when time runs out.
  useEffect(() => {
    if (stage !== "exam" || !attempt) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          window.clearInterval(timer);
          void submit(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, attempt, submit]);

  async function start(assessment: Assessment) {
    if (startingLevel !== null) return;
    setStartingLevel(assessment.level);
    setError("");
    try {
      const created = await phase3.startAssessment(assessment.level);
      setAttempt(created);
      setAnswers(created.questions.map(() => null));
      setProjectTitle("");
      setProjectLiveUrl("");
      setProjectGithubUrl("");
      setExplain("");
      setResult(null);
      setExamError("");
      submittedRef.current = false;
      const fromExpiry = secondsUntil(created.expiresAt);
      setSecondsLeft(
        fromExpiry > 30 ? fromExpiry : (assessment.durationMinutes || 15) * 60,
      );
      setStage("exam");
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(errorMessage(e, "Could not start this assessment. Please try again."));
    } finally {
      setStartingLevel(null);
    }
  }

  function backToList() {
    setStage("list");
    setAttempt(null);
    setResult(null);
    load();
  }

  async function shareCertificate(code: string) {
    const url = `${window.location.origin}/verify/${code}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "My verified Kovimera certificate",
          text: "I proved this skill on Kovimera — verify it here:",
          url,
        });
        return;
      }
      throw new Error("no-share");
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      } catch {
        setCopied(false);
      }
    }
  }

  return (
    <AppShell wide>
      <MobileTopBar />
      <div className="fade-up">
        <header>
          <h1 className="text-[25px] font-extrabold tracking-tight">Verified Assessments</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            Timed questions plus a real project. Pass, and recruiters get a certificate they can verify.
          </p>
        </header>

        {stage === "list" && (
          <>
            {assessments === null ? (
              <Loading label="Loading assessments…" />
            ) : error && assessments.length === 0 ? (
              <div className="mt-5">
                <ErrorState message={error} onRetry={() => { setError(""); load(); }} />
              </div>
            ) : assessments.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  title="No assessments available yet"
                  body="Keep learning — level assessments will open here as your path grows."
                  action={
                    <Link href="/learn" className={primaryBtn}>
                      Back to learning <Icon name="arrowRight" size={16} />
                    </Link>
                  }
                />
              </div>
            ) : (
              <>
                {error && (
                  <p className="mt-4 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
                    {error}
                  </p>
                )}
                <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                  {assessments.map((assessment) => {
                    const cooldown = cooldownLabel(assessment.cooldownUntil, now);
                    return (
                      <article
                        key={assessment.level}
                        className={`rounded-[22px] border bg-card p-5 ${
                          assessment.verified ? "border-teal/50" : "border-line"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`grid h-12 w-12 shrink-0 place-items-center rounded-[16px] text-[17px] font-extrabold ${
                              assessment.verified
                                ? "bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
                                : "bg-teal/15 text-teal"
                            }`}
                          >
                            {assessment.level}
                          </span>
                          <div className="min-w-0 flex-1">
                            <h2 className="text-[16.5px] font-extrabold leading-snug">
                              {assessment.title}
                              {assessment.verified && <VerifiedBadge />}
                            </h2>
                            <p className="mt-0.5 text-[13px] font-semibold text-faint">
                              {assessment.skillName || `Level ${assessment.level} skill`}
                            </p>
                          </div>
                          {assessment.bestScore !== undefined && (
                            <span className="shrink-0 text-right">
                              <span className="block text-[17px] font-extrabold text-teal">
                                {assessment.bestScore}%
                              </span>
                              <span className="block text-[10.5px] font-extrabold uppercase tracking-wide text-faint">
                                Best
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="mt-4 flex flex-wrap gap-1.5">
                          <Chip tone="grey">
                            <Icon name="clock" size={13} /> {assessment.durationMinutes} min
                          </Chip>
                          <Chip tone="grey">{assessment.questionCount} questions</Chip>
                          {assessment.passMark > 0 && <Chip tone="grey">Pass {assessment.passMark}%</Chip>}
                          {assessment.verified && <Chip>Verified ✓</Chip>}
                          {cooldown && <Chip tone="gold">{cooldown}</Chip>}
                        </div>

                        <button
                          onClick={() => start(assessment)}
                          disabled={startingLevel !== null || Boolean(cooldown)}
                          className={`${assessment.verified ? ghostBtn : primaryBtn} mt-4 w-full`}
                        >
                          <Icon name="award" size={17} />
                          {startingLevel === assessment.level
                            ? "Preparing your exam…"
                            : cooldown
                              ? cooldown
                              : assessment.verified
                                ? "Retake to raise your score"
                                : "Start assessment"}
                        </button>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            {certificates.length > 0 && (
              <section className="mt-7" aria-label="My certificates">
                <SectionLabel>My certificates</SectionLabel>
                <div className="mt-2.5 overflow-hidden rounded-[20px] border border-line bg-card">
                  {certificates.map((cert) => (
                    <div
                      key={cert.code}
                      className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3.5 last:border-b-0"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-gold/15 text-gold">
                        <Icon name="award" size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14.5px] font-extrabold">{cert.skillName}</p>
                        <p className="text-[12.5px] font-semibold text-faint">
                          {cert.score}%{cert.level !== undefined ? ` · Level ${cert.level}` : ""}
                          {cert.issuedAt
                            ? ` · ${new Date(cert.issuedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
                            : ""}
                        </p>
                      </div>
                      <Link
                        href={`/verify/${cert.code}`}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal/45 bg-teal/10 px-3.5 py-2 text-[13px] font-extrabold text-teal transition active:scale-95"
                      >
                        <Icon name="shield" size={15} /> Verify
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {stage === "exam" && attempt && (
          <section className="mt-5" aria-label="Assessment exam">
            <div className="sticky top-3 z-20 rounded-[20px] border border-line-2 bg-[#0a1c36]/95 p-4 shadow-[0_16px_40px_rgba(0,0,0,0.4)] backdrop-blur-xl">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="min-w-0 flex-1 truncate text-[16px] font-extrabold">
                  Level {attempt.level}
                  {attempt.skillName ? ` · ${attempt.skillName}` : ""}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] font-extrabold ${
                    secondsLeft <= 120 ? "bg-rose/15 text-rose" : "bg-teal/15 text-teal"
                  }`}
                  aria-label={`${formatCountdown(secondsLeft)} remaining`}
                >
                  <Icon name="clock" size={16} /> {formatCountdown(secondsLeft)}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1">
                  <ProgressBar
                    percent={attempt.questions.length ? (answeredCount / attempt.questions.length) * 100 : 0}
                  />
                </div>
                <span className="text-[12.5px] font-extrabold text-muted">
                  {answeredCount}/{attempt.questions.length} answered
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-3.5">
              {attempt.questions.map((question, qIndex) => (
                <fieldset key={question.id} className="rounded-[20px] border border-line bg-card p-5">
                  <legend className="sr-only">Question {qIndex + 1}</legend>
                  <p className="text-[15.5px] font-extrabold leading-snug">
                    <span className="mr-2 text-teal">{qIndex + 1}.</span>
                    {question.question}
                  </p>
                  <div className="mt-3.5 space-y-2">
                    {question.options.map((option, oIndex) => {
                      const selected = answers[qIndex] === oIndex;
                      return (
                        <label
                          key={oIndex}
                          className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-[14.5px] font-bold transition active:scale-[0.99] ${
                            selected
                              ? "border-teal bg-teal/12 text-teal"
                              : "border-line-2 bg-navy/40 text-[#e6eefb] hover:border-teal/45"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`assessment-q-${question.id}`}
                            checked={selected}
                            onChange={() =>
                              setAnswers((prev) =>
                                prev.map((a, i) => (i === qIndex ? oIndex : a)),
                              )
                            }
                            className="h-5 w-5 shrink-0 accent-[#2dd4bf]"
                          />
                          {option}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>

            <section className="mt-5 rounded-[22px] border border-gold/35 bg-card p-5" aria-label="Project proof">
              <h3 className="flex items-center gap-2 text-[16.5px] font-extrabold">
                <Icon name="rocket" size={20} className="text-gold" /> Your project proof
              </h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
                Answers show knowledge — a shipped project proves skill. Add yours here.
              </p>
              <div className="mt-4 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-extrabold">Project title *</span>
                  <input
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    placeholder="e.g. My portfolio site with contact form"
                    className={inputClass}
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-extrabold">Live link (optional)</span>
                    <input
                      value={projectLiveUrl}
                      onChange={(e) => setProjectLiveUrl(e.target.value)}
                      placeholder="https://your-project.example.com"
                      inputMode="url"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-extrabold">GitHub link (optional)</span>
                    <input
                      value={projectGithubUrl}
                      onChange={(e) => setProjectGithubUrl(e.target.value)}
                      placeholder="https://github.com/you/project"
                      inputMode="url"
                      className={inputClass}
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-extrabold">
                    Explain your project in your own words *
                  </span>
                  <textarea
                    value={explain}
                    onChange={(e) => setExplain(e.target.value)}
                    placeholder="What did you build, which concepts did you use, and what was hard?"
                    rows={4}
                    className={`${inputClass} py-3 leading-relaxed`}
                  />
                </label>
              </div>
            </section>

            {examError && (
              <p className="mt-4 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
                {examError}
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-2.5 pb-4">
              <button onClick={() => submit(false)} disabled={submitting} className={primaryBtn}>
                <Icon name="award" size={18} />
                {submitting ? "Submitting…" : "Submit assessment"}
              </button>
              <button onClick={backToList} disabled={submitting} className={ghostBtn}>
                Leave exam
              </button>
              <span className="self-center text-[12.5px] font-semibold text-faint">
                Time out? Your answers submit automatically.
              </span>
            </div>
          </section>
        )}

        {stage === "result" && result && (
          <section
            className={`pop-in mt-5 rounded-[24px] border bg-card p-6 text-center ${
              result.passed ? "border-teal/50" : "border-gold/40"
            }`}
            aria-label="Assessment result"
          >
            <span
              className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${
                result.passed
                  ? "bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
                  : "bg-gradient-to-br from-[#fcd34d] to-gold-dark text-[#2b1a00]"
              }`}
            >
              <Icon name={result.passed ? "award" : "target"} size={32} />
            </span>
            <h2 className="mt-4 text-[24px] font-extrabold tracking-tight">
              {result.passed ? "Skill verified!" : "So close — keep going"}
            </h2>
            <p className="mt-1.5 text-[14px] text-muted">
              {result.skillName || attempt?.skillName || "Assessment"} · {result.correctCount}/
              {result.totalCount} correct
            </p>
            <p className={`mt-5 text-[52px] font-extrabold leading-none ${result.passed ? "text-teal" : "text-gold"}`}>
              {result.score}
              <span className="text-[26px]">%</span>
            </p>
            <p className="mx-auto mt-3 max-w-md text-[14px] leading-relaxed text-muted">
              {result.passed
                ? "This skill now shows as verified on your portfolio, with a certificate anyone can check."
                : "Review the concepts, improve your project, and retake after the cooldown. Every attempt teaches you something."}
            </p>
            {!result.passed && cooldownLabel(result.cooldownUntil, now) && (
              <p className="mt-3">
                <Chip tone="gold">
                  <Icon name="clock" size={13} /> {cooldownLabel(result.cooldownUntil, now)}
                </Chip>
              </p>
            )}

            {result.certificate && (
              <div className="mx-auto mt-6 max-w-md rounded-2xl border border-teal/40 bg-teal/5 p-4">
                <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-faint">
                  Certificate code
                </p>
                <p className="mt-1 break-all font-mono text-[17px] font-extrabold text-teal">
                  {result.certificate.code}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <Link href={`/verify/${result.certificate.code}`} className={primaryBtn}>
                    <Icon name="shield" size={17} /> View certificate
                  </Link>
                  <button onClick={() => shareCertificate(result.certificate!.code)} className={ghostBtn}>
                    <Icon name="share" size={16} /> {copied ? "Link copied!" : "Share"}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-7 flex flex-wrap justify-center gap-2.5">
              <button onClick={backToList} className={result.certificate ? ghostBtn : primaryBtn}>
                Back to assessments
              </button>
              <Link href="/learn" className={ghostBtn}>
                Keep learning <Icon name="arrowRight" size={16} />
              </Link>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
