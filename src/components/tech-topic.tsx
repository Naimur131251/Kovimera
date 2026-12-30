"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api";
import {
  errorData,
  readSavedCheatSheet,
  saveCheatSheetOffline,
  tech,
  type CheatSheet,
  type Doubt,
  type ExamQuestion,
  type ExamStart,
  type ExamSubmitResult,
  type TechRevision,
  type TechTopicPage,
  type TopicProgress,
} from "@/lib/tech";
import { Icon } from "./icons";
import { AppShell } from "./shell";
import { Chip, ErrorState, Loading, ProgressBar, ghostBtn, primaryBtn } from "./ui";

/**
 * Phase 5 topic flow: Video → Practice → Exam → Cheat Sheet → Revision.
 *
 * Protection here is deterrents, not guarantees (labelled as such):
 * moving watermark, context-menu / shortcut blocking on protected areas,
 * blur + pause when the tab is hidden, no download button, print notice.
 * A determined user can still photograph the screen — the watermark makes
 * leaks traceable, and the server-side exam gate is the real lock.
 */

type Step = 1 | 2 | 3 | 4 | 5;

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function TechTopicView({ trackSlug, slug }: { trackSlug: string; slug: string }) {
  const [data, setData] = useState<TechTopicPage | null>(null);
  const [progress, setProgress] = useState<TopicProgress | null>(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>(1);
  const [toast, setToast] = useState("");
  const [away, setAway] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  }, []);

  /* ----- watch state ----- */
  const [watchStarted, setWatchStarted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [marking, setMarking] = useState(false);
  const [watchError, setWatchError] = useState("");
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  /* ----- practice state ----- */
  const [practiceCode, setPracticeCode] = useState("");
  const [taskCode, setTaskCode] = useState<Record<string, string>>({});
  const [taskFeedback, setTaskFeedback] = useState<Record<string, string>>({});
  const [taskBusy, setTaskBusy] = useState("");
  const [hintShown, setHintShown] = useState<Set<string>>(new Set());
  const [videoStart, setVideoStart] = useState<number | null>(null);
  const videoWrapRef = useRef<HTMLDivElement | null>(null);

  /* ----- doubts state ----- */
  const [doubts, setDoubts] = useState<Doubt[] | null>(null);
  const [doubtQuestion, setDoubtQuestion] = useState("");
  const [doubtTimestamp, setDoubtTimestamp] = useState("");
  const [doubtBusy, setDoubtBusy] = useState(false);
  const [doubtError, setDoubtError] = useState("");

  /* ----- revision state ----- */
  const [revision, setRevision] = useState<TechRevision | null>(null);
  const [revAttempt, setRevAttempt] = useState<{
    attemptId: string;
    questions: ExamQuestion[];
    stage?: number;
  } | null>(null);
  const [revAnswers, setRevAnswers] = useState<Record<string, number>>({});
  const [revCurrent, setRevCurrent] = useState(0);
  const [revBusy, setRevBusy] = useState(false);
  const [revError, setRevError] = useState("");
  const [revResult, setRevResult] = useState<{
    score: number;
    passed: boolean;
    nextDueAt?: string;
    stage?: number;
  } | null>(null);
  const revisionLoadTried = useRef(false);

  /* ----- exam state ----- */
  const [exam, setExam] = useState<ExamStart | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentQ, setCurrentQ] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [examBusy, setExamBusy] = useState(false);
  const [examError, setExamError] = useState("");
  const [result, setResult] = useState<ExamSubmitResult | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const examActiveRef = useRef(false);
  const submitRef = useRef<() => void>(() => undefined);

  /* ----- cheat sheet state ----- */
  const [sheet, setSheet] = useState<CheatSheet | null>(null);
  const [sheetError, setSheetError] = useState("");
  const [sheetOffline, setSheetOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const sheetLoadTried = useRef(false);

  const load = useCallback(() => {
    tech
      .topic(trackSlug, slug)
      .then((page) => {
        setData(page);
        setProgress(page.progress);
        setPracticeCode(page.topic.practice?.starterCode || "");
        setTaskCode(
          Object.fromEntries(page.topic.practiceTasks.map((t) => [t.id, t.starterCode])),
        );
        if (page.topic.videoDurationSec && page.progress.watchedPercent > 0) {
          setElapsed(
            Math.floor((page.progress.watchedPercent / 100) * page.topic.videoDurationSec),
          );
        }
        setStep(
          page.progress.examPassed
            ? 4
            : page.progress.videoCompleted &&
                (page.topic.practiceTasks.length === 0 || page.progress.practiceCompleted)
              ? 3
              : page.progress.videoCompleted
                ? 2
                : 1,
        );
      })
      .catch((e: unknown) =>
        setError(
          e instanceof ApiError ? e.message : "Could not load this topic. Please try again.",
        ),
      );
  }, [trackSlug, slug]);

  useEffect(load, [load]);

  useEffect(() => {
    tech
      .doubts(trackSlug, slug)
      .then(setDoubts)
      .catch(() => setDoubts([]));
  }, [trackSlug, slug]);

  const topic = data?.topic;
  const durationSec = topic?.videoDurationSec;
  const thresholdSec = durationSec ? Math.ceil(durationSec * 0.8) : 60;
  const watchedPercent = durationSec
    ? Math.min(100, Math.round((elapsed / durationSec) * 100))
    : Math.min(95, Math.round((elapsed / 60) * 80));
  const canMarkWatched =
    elapsed >= thresholdSec || (progress?.watchedPercent ?? 0) >= 80;

  /* Watch timer: counts real seconds with this tab visible after the
     learner starts it. Honest approximation — YouTube seeking is not
     detected, but seeking cannot shorten the real time required. */
  useEffect(() => {
    if (!watchStarted || progress?.videoCompleted) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [watchStarted, progress?.videoCompleted]);

  /* Periodic watch progress sync (best-effort). */
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  useEffect(() => {
    if (!watchStarted || progress?.videoCompleted) return;
    const id = window.setInterval(() => {
      const pct = durationSec
        ? Math.min(100, Math.round((elapsedRef.current / durationSec) * 100))
        : Math.min(95, Math.round((elapsedRef.current / 60) * 80));
      tech.watch(trackSlug, slug, { watchedPercent: pct, completed: false }).catch(() => undefined);
    }, 15000);
    return () => window.clearInterval(id);
  }, [watchStarted, progress?.videoCompleted, durationSec, trackSlug, slug]);

  /* 1s clock for exam timer + cooldown countdowns. */
  const cooldownUntil = result?.cooldownUntil || progress?.cooldownUntil;
  const cooldownLeft = cooldownUntil
    ? Math.max(0, Math.ceil((new Date(cooldownUntil).getTime() - now) / 1000))
    : 0;
  useEffect(() => {
    if (!exam && cooldownLeft <= 0) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [exam, cooldownLeft]);

  /* Deterrent: leaving the tab blurs protected content, pauses the video
     (YouTube postMessage), and counts as a tab switch during an exam. */
  useEffect(() => {
    function onVisibility() {
      if (document.hidden) {
        setAway(true);
        try {
          iframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
            "*",
          );
        } catch {
          /* pause is best-effort */
        }
        if (examActiveRef.current) setTabSwitches((n) => n + 1);
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  /* Deterrent: block devtools / view-source / save / print shortcuts on
     this page. Typing in inputs/textareas (practice editor) is untouched,
     except F12. */
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const editable =
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLInputElement ||
        target?.isContentEditable === true;
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blocked =
        e.key === "F12" ||
        (!editable &&
          ((mod && e.shiftKey && ["i", "j", "c"].includes(key)) ||
            (mod && ["u", "s", "p"].includes(key))));
      if (blocked) {
        e.preventDefault();
        showToast("Protected content — this stays inside Kovimera.");
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showToast]);

  function onProtectedContextMenu(e: React.MouseEvent) {
    const target = e.target as HTMLElement;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) return;
    if (target.closest("[data-protected]")) {
      e.preventDefault();
      showToast("Protected content — this stays inside Kovimera.");
    }
  }

  async function markWatched() {
    if (marking) return;
    setMarking(true);
    setWatchError("");
    try {
      const updated = await tech.watch(trackSlug, slug, {
        watchedPercent: Math.max(watchedPercent, 80),
        completed: true,
      });
      setProgress((prev) =>
        prev
          ? {
              ...prev,
              watchedPercent: Math.max(prev.watchedPercent, updated.watchedPercent, 80),
              videoCompleted: true,
            }
          : updated,
      );
      showToast("Video step complete — practice is next.");
      setStep(2);
    } catch (e) {
      setWatchError(
        e instanceof ApiError ? e.message : "Could not save your watch progress. Try again.",
      );
    } finally {
      setMarking(false);
    }
  }

  async function markStudied() {
    if (marking) return;
    setMarking(true);
    setWatchError("");
    try {
      const updated = await tech.watch(trackSlug, slug, {
        watchedPercent: 100,
        completed: true,
      });
      setProgress((prev) =>
        prev ? { ...prev, watchedPercent: 100, videoCompleted: true } : updated,
      );
      showToast("Study step complete — practice is next.");
      setStep(2);
    } catch (e) {
      setWatchError(
        e instanceof ApiError ? e.message : "Could not save your progress. Try again.",
      );
    } finally {
      setMarking(false);
    }
  }

  /* ----- exam ----- */
  async function startExam() {
    if (examBusy) return;
    setExamBusy(true);
    setExamError("");
    setResult(null);
    try {
      const started = await tech.examStart(trackSlug, slug);
      setExam(started);
      setAnswers({});
      setCurrentQ(0);
      setTabSwitches(0);
      setNow(Date.now());
      examActiveRef.current = true;
    } catch (e) {
      const cd = errorData(e).cooldownUntil;
      if (typeof cd === "string") {
        setProgress((prev) => (prev ? { ...prev, cooldownUntil: cd } : prev));
        setNow(Date.now());
      }
      setExamError(
        e instanceof ApiError ? e.message : "Could not start the exam. Please try again.",
      );
    } finally {
      setExamBusy(false);
    }
  }

  const submitExam = useCallback(async () => {
    if (!exam || examBusy) return;
    setExamBusy(true);
    setExamError("");
    try {
      const res = await tech.examSubmit(trackSlug, slug, {
        attemptId: exam.attemptId,
        answers,
        tabSwitches,
      });
      examActiveRef.current = false;
      setResult(res);
      setNow(Date.now());
      setProgress((prev) =>
        prev
          ? {
              ...prev,
              videoCompleted: true,
              examPassed: prev.examPassed || res.passed,
              bestScore: Math.max(prev.bestScore ?? 0, res.score),
              attempts: prev.attempts + 1,
              cooldownUntil: res.cooldownUntil,
              cheatSheetUnlocked: prev.cheatSheetUnlocked || res.cheatSheetUnlocked || res.passed,
              status: res.passed ? "passed" : prev.status,
            }
          : prev,
      );
      if (res.passed) sheetLoadTried.current = false;
    } catch (e) {
      setExamError(
        e instanceof ApiError ? e.message : "Could not submit the exam. Please try again.",
      );
    } finally {
      setExamBusy(false);
    }
  }, [exam, examBusy, answers, tabSwitches, trackSlug, slug]);
  submitRef.current = () => void submitExam();

  const examLeft = exam?.expiresAt
    ? Math.max(0, Math.ceil((new Date(exam.expiresAt).getTime() - now) / 1000))
    : null;
  const timeUp = exam !== null && !result && examLeft !== null && examLeft <= 0;
  useEffect(() => {
    if (timeUp) submitRef.current();
  }, [timeUp]);

  /* ----- cheat sheet ----- */
  const sheetUnlocked = Boolean(progress?.cheatSheetUnlocked || progress?.examPassed);
  useEffect(() => {
    if (step !== 4 || !sheetUnlocked || sheetLoadTried.current) return;
    sheetLoadTried.current = true;
    tech
      .cheatSheet(trackSlug, slug)
      .then((fresh) => {
        setSheet(fresh);
        setSheetOffline(false);
        const saved = readSavedCheatSheet(slug);
        if (saved) setSavedAt(saved.savedAt);
      })
      .catch((e: unknown) => {
        const saved = readSavedCheatSheet(slug);
        if (saved) {
          setSheet(saved.sheet);
          setSavedAt(saved.savedAt);
          setSheetOffline(true);
        } else {
          setSheetError(
            e instanceof ApiError
              ? e.message
              : "Could not load your cheat sheet. Please try again.",
          );
        }
      });
  }, [step, sheetUnlocked, trackSlug, slug]);

  function saveOffline() {
    if (!sheet) return;
    try {
      const saved = saveCheatSheetOffline(slug, sheet);
      setSavedAt(saved.savedAt);
      showToast("Saved inside Kovimera — viewable offline in the app.");
    } catch {
      showToast("Could not save on this device (storage may be full).");
    }
  }

  async function viewPdf() {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfError("");
    try {
      const { token, url } = await tech.cheatSheetToken(trackSlug, slug);
      const blob = await tech.cheatSheetPdfBlob(url, token);
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      // #toolbar=0 hides the browser PDF viewer's own toolbar where supported.
      setPdfUrl(`${URL.createObjectURL(blob)}#toolbar=0`);
    } catch (e) {
      setPdfError(
        e instanceof ApiError ? e.message : "Could not open the PDF. Please try again.",
      );
    } finally {
      setPdfBusy(false);
    }
  }

  function closePdf() {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl.split("#")[0]);
    setPdfUrl(null);
  }


  async function checkTask(taskId: string) {
    if (taskBusy) return;
    setTaskBusy(taskId);
    try {
      const res = await tech.practiceComplete(
        trackSlug,
        slug,
        taskId,
        taskCode[taskId] ?? "",
      );
      setTaskFeedback((prev) => ({
        ...prev,
        [taskId]:
          res.feedback ||
          (res.correct
            ? "Correct — task complete. Well done!"
            : "Not quite yet — check the prompt and try again."),
      }));
      if (res.correct) {
        setProgress((prev) => {
          if (!prev) return prev;
          const done = prev.practiceDone.includes(taskId)
            ? prev.practiceDone
            : [...prev.practiceDone, taskId];
          const total = res.practiceTotal || prev.practiceTotal || done.length;
          return {
            ...prev,
            practiceDone: done,
            practiceTotal: total,
            practiceCompleted: done.length >= total,
          };
        });
      }
    } catch (e) {
      setTaskFeedback((prev) => ({
        ...prev,
        [taskId]:
          e instanceof ApiError ? e.message : "Could not check your code. Please try again.",
      }));
    } finally {
      setTaskBusy("");
    }
  }

  async function askDoubt(e: React.FormEvent) {
    e.preventDefault();
    const question = doubtQuestion.trim();
    if (!question) {
      setDoubtError("Write your question first.");
      return;
    }
    let timestampSec: number | undefined;
    const ts = doubtTimestamp.trim();
    if (ts) {
      const match = ts.match(/^(?:(\d+):)?([0-5]?\d)$/);
      if (!match) {
        setDoubtError("Video time should look like mm:ss, for example 1:35.");
        return;
      }
      timestampSec = Number(match[1] || 0) * 60 + Number(match[2]);
    }
    setDoubtBusy(true);
    setDoubtError("");
    try {
      const created = await tech.askDoubt(trackSlug, slug, { question, timestampSec });
      setDoubts((prev) => [created, ...(prev || [])]);
      setDoubtQuestion("");
      setDoubtTimestamp("");
      showToast("Doubt sent — the team will answer here.");
    } catch (err) {
      setDoubtError(
        err instanceof ApiError ? err.message : "Could not send your doubt. Please try again.",
      );
    } finally {
      setDoubtBusy(false);
    }
  }

  /** Jump back to the video at a timestamp (weak-area review). */
  function reviewVideoAt(sec?: number) {
    setStep(1);
    if (sec !== undefined && topic?.hasVideo) {
      setVideoStart(sec);
      showToast(`Review the video from ${formatClock(sec)}.`);
    }
    window.setTimeout(() => {
      videoWrapRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  /* Revision schedule for step 5 */
  useEffect(() => {
    if (step !== 5 || !progress?.examPassed || revisionLoadTried.current) return;
    revisionLoadTried.current = true;
    tech
      .revision()
      .then(setRevision)
      .catch(() => setRevision({ due: [], upcoming: [], dueCount: 0 }));
  }, [step, progress?.examPassed]);

  async function startRevision() {
    if (revBusy) return;
    setRevBusy(true);
    setRevError("");
    setRevResult(null);
    try {
      const started = await tech.revisionStart(slug);
      setRevAttempt(started);
      setRevAnswers({});
      setRevCurrent(0);
    } catch (e) {
      setRevError(
        e instanceof ApiError ? e.message : "Could not start revision. Please try again.",
      );
    } finally {
      setRevBusy(false);
    }
  }

  async function submitRevision() {
    if (!revAttempt || revBusy) return;
    setRevBusy(true);
    setRevError("");
    try {
      const res = await tech.revisionSubmit(slug, {
        attemptId: revAttempt.attemptId,
        answers: revAnswers,
      });
      setRevResult(res);
      setRevAttempt(null);
      revisionLoadTried.current = false;
      tech.revision().then(setRevision).catch(() => undefined);
    } catch (e) {
      setRevError(
        e instanceof ApiError ? e.message : "Could not submit revision. Please try again.",
      );
    } finally {
      setRevBusy(false);
    }
  }

  const watermarkText = useMemo(() => {
    const w = sheet?.watermark || data?.watermark;
    if (!w) return "";
    return [w.name, w.email].filter(Boolean).join(" · ");
  }, [sheet, data]);

  const practiceGateOpen =
    !topic || topic.practiceTasks.length === 0 || Boolean(progress?.practiceCompleted);
  const steps: { n: Step; label: string; done: boolean }[] = [
    { n: 1, label: "Video", done: Boolean(progress?.videoCompleted) },
    { n: 2, label: "Practice", done: practiceGateOpen && Boolean(progress?.videoCompleted) },
    { n: 3, label: "Exam", done: Boolean(progress?.examPassed) },
    { n: 4, label: "Cheat Sheet", done: sheetUnlocked },
    { n: 5, label: "Revision", done: Boolean(progress?.examPassed) },
  ];

  return (
    <AppShell wide>
      <div className="fade-up" onContextMenu={onProtectedContextMenu}>
        <div className="flex items-center gap-3">
          <Link
            href="/tech"
            aria-label="Back to tech tracks"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-card active:scale-95"
          >
            <Icon name="back" size={20} />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-extrabold uppercase tracking-[0.14em] text-teal">
              {trackSlug.toUpperCase()} Track{topic?.moduleTitle ? ` · ${topic.moduleTitle}` : ""}
            </p>
            <h1 className="truncate text-[22px] font-extrabold leading-tight tracking-tight">
              {topic?.title || "Topic"}
            </h1>
          </div>
          {progress?.examPassed && <Chip tone="gold">Proven ✓</Chip>}
        </div>

        {data === null && !error ? (
          <Loading label="Loading topic…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState
              message={error}
              onRetry={() => {
                setError("");
                setData(null);
                load();
              }}
            />
            <p className="mt-4 text-center">
              <Link href="/tech" className="text-sm font-extrabold text-teal">
                ← Back to Tech Tracks
              </Link>
            </p>
          </div>
        ) : topic && progress ? (
          <>
            {topic.summary && (
              <p className="mt-3 text-[14px] leading-relaxed text-muted">{topic.summary}</p>
            )}

            {/* 3-step header */}
            <ol className="mt-5 flex gap-2" aria-label="Topic steps">
              {steps.map((s) => (
                <li key={s.n} className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setStep(s.n)}
                    aria-current={step === s.n ? "step" : undefined}
                    className={`flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl border px-1 py-2.5 text-[11.5px] font-extrabold transition active:scale-95 sm:gap-2 sm:px-2 sm:text-[13px] ${
                      step === s.n
                        ? "border-teal bg-teal text-[#03211c]"
                        : s.done
                          ? "border-teal/45 bg-teal/10 text-teal"
                          : "border-line bg-card text-muted hover:text-ink"
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] ${
                        step === s.n
                          ? "bg-[#03211c]/15"
                          : s.done
                            ? "bg-teal/20"
                            : "bg-[rgba(148,190,233,0.14)]"
                      }`}
                    >
                      {s.done && step !== s.n ? <Icon name="check" size={13} /> : s.n}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </button>
                </li>
              ))}
            </ol>

            {/* ---------- Step 1: Video ---------- */}
            {step === 1 && (
              <section className="mt-5" aria-label="Watch the video lesson">
                {topic.hasVideo && topic.youtubeId ? (
                  <>
                    <div
                      ref={videoWrapRef}
                      data-protected
                      className="relative aspect-video w-full overflow-hidden rounded-[20px] border border-line-2 bg-black"
                    >
                      <iframe
                        ref={iframeRef}
                        title={`${topic.title} video lesson`}
                        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(topic.youtubeId)}?rel=0&modestbranding=1&enablejsapi=1${videoStart !== null ? `&start=${videoStart}&autoplay=1` : ""}`}
                        className={`h-full w-full ${away ? "blur-md" : ""}`}
                        allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                      />
                      {/* Moving watermark (deterrent: screenshots stay traceable) */}
                      <div
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                        aria-hidden="true"
                      >
                        <span className="watermark-drift absolute left-0 top-0 whitespace-nowrap text-[13px] font-extrabold text-white/35 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
                          {watermarkText}
                        </span>
                        <span
                          className="watermark-drift absolute left-0 top-0 whitespace-nowrap text-[13px] font-extrabold text-white/25 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]"
                          style={{ animationDelay: "-13s" }}
                        >
                          {watermarkText}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2.5 text-[12.5px] leading-relaxed text-faint">
                      Use the player controls for playback speed and captions (CC) if the video
                      provides them. Leaving this tab pauses and blurs the video.
                    </p>

                    {progress.videoCompleted ? (
                      <p
                        className="mt-4 flex items-center gap-2 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-3 text-sm font-bold text-teal"
                        role="status"
                      >
                        <Icon name="check" size={17} /> Watch step complete — rewatch any time.
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="ml-auto shrink-0 font-extrabold underline"
                        >
                          Go to practice →
                        </button>
                      </p>
                    ) : (
                      <div className="mt-4 rounded-[20px] border border-line bg-card p-4">
                        {!watchStarted ? (
                          <>
                            <p className="text-sm leading-relaxed text-muted">
                              Press play on the video, then start the watch timer. We estimate
                              watch time from real time spent here with the video open — seeking
                              ahead does not shorten it, and the exam is the real proof.
                            </p>
                            <button
                              type="button"
                              onClick={() => setWatchStarted(true)}
                              className={`${primaryBtn} mt-3.5 w-full sm:w-auto`}
                            >
                              <Icon name="play" size={17} filled /> Start watch timer
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="flex items-center justify-between text-[13px] font-bold text-muted">
                              <span>
                                Watched ≈ {formatClock(elapsed)}
                                {durationSec ? ` of ${formatClock(durationSec)}` : ""}
                              </span>
                              <span>
                                {canMarkWatched
                                  ? "Ready ✓"
                                  : `${formatClock(thresholdSec - elapsed)} to go`}
                              </span>
                            </div>
                            <div className="mt-2">
                              <ProgressBar
                                percent={Math.min(100, (elapsed / thresholdSec) * 100)}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={markWatched}
                              disabled={!canMarkWatched || marking}
                              className={`${primaryBtn} mt-3.5 w-full sm:w-auto`}
                            >
                              {marking
                                ? "Saving…"
                                : canMarkWatched
                                  ? "Mark as watched — go to practice"
                                  : `Keep watching (${formatClock(thresholdSec - elapsed)} left)`}
                            </button>
                          </>
                        )}
                        {watchError && (
                          <p className="mt-3 text-[13px] font-semibold text-rose" role="alert">
                            {watchError}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-[20px] border border-dashed border-line-2 bg-card/60 p-6 text-center">
                    <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold/15 text-gold">
                      <Icon name="video" size={26} />
                    </span>
                    <p className="mt-3 text-base font-extrabold">Video coming soon</p>
                    <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                      The video for this topic is being prepared. Study the written lesson below —
                      it covers everything the exam asks — then continue.
                    </p>
                    {progress.videoCompleted ? (
                      <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-teal/40 bg-teal/10 px-4 py-2.5 text-sm font-extrabold text-teal" role="status">
                        <Icon name="check" size={16} /> Study step complete
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={markStudied}
                        disabled={marking}
                        className={`${primaryBtn} mt-4`}
                      >
                        {marking ? "Saving…" : "I have studied this topic — go to practice"}
                      </button>
                    )}
                    {watchError && (
                      <p className="mt-3 text-[13px] font-semibold text-rose" role="alert">
                        {watchError}
                      </p>
                    )}
                  </div>
                )}

                {/* Written lesson — always available */}
                <LessonBody topic={topic} />

                {/* Ask a doubt */}
                <section
                  className="mt-7 rounded-[20px] border border-line-2 bg-card p-4 sm:p-5"
                  aria-label="Ask a doubt"
                >
                  <p className="text-[11px] font-extrabold tracking-[0.16em] text-gold">
                    STUCK? ASK A DOUBT
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    Ask the Kovimera team about this topic. Add the video time (mm:ss) if your
                    question is about a specific moment.
                  </p>
                  <form onSubmit={askDoubt} className="mt-3.5 space-y-3">
                    <div>
                      <label htmlFor="doubt-question" className="mb-1.5 block text-sm font-bold">
                        Your question
                      </label>
                      <textarea
                        id="doubt-question"
                        value={doubtQuestion}
                        onChange={(e) => setDoubtQuestion(e.target.value)}
                        rows={3}
                        className="w-full resize-y rounded-2xl border border-line-2 bg-navy/60 px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-faint"
                        placeholder="e.g. Why do we close the &lt;p&gt; tag?"
                      />
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label htmlFor="doubt-time" className="mb-1.5 block text-sm font-bold">
                          Video time (optional)
                        </label>
                        <input
                          id="doubt-time"
                          value={doubtTimestamp}
                          onChange={(e) => setDoubtTimestamp(e.target.value)}
                          placeholder="mm:ss"
                          inputMode="numeric"
                          className="min-h-12 w-28 rounded-2xl border border-line-2 bg-navy/60 px-4 text-[15px] text-ink placeholder:text-faint"
                        />
                      </div>
                      <button type="submit" disabled={doubtBusy} className={primaryBtn}>
                        {doubtBusy ? "Sending…" : "Ask doubt"}
                      </button>
                    </div>
                    {doubtError && (
                      <p className="text-[13px] font-semibold text-rose" role="alert">
                        {doubtError}
                      </p>
                    )}
                  </form>
                  {doubts && doubts.length > 0 && (
                    <ul className="mt-5 space-y-3 border-t border-line pt-4">
                      {doubts.map((doubt) => (
                        <li key={doubt.id} className="rounded-2xl border border-line bg-navy/40 p-4">
                          <p className="whitespace-pre-wrap text-[14px] font-semibold leading-relaxed">
                            {doubt.question}
                            {doubt.timestampSec !== undefined && (
                              <span className="ml-2 text-[12px] font-extrabold text-gold">
                                at {formatClock(doubt.timestampSec)}
                              </span>
                            )}
                          </p>
                          {doubt.answer ? (
                            <p className="mt-2 rounded-xl border border-teal/35 bg-teal/10 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#d7f5ee]">
                              <b>Answer{doubt.answeredBy ? ` from ${doubt.answeredBy}` : ""}:</b>{" "}
                              {doubt.answer}
                            </p>
                          ) : (
                            <p className="mt-2 text-[12.5px] font-bold text-faint">
                              Waiting for an answer from the team…
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

              </section>
            )}


            {/* ---------- Step 2: Practice ---------- */}
            {step === 2 && (
              <section className="mt-5" aria-label="Practice tasks">
                {!progress.videoCompleted ? (
                  <div className="rounded-[20px] border border-dashed border-line-2 bg-card/60 p-6 text-center">
                    <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[rgba(148,190,233,0.12)] text-muted">
                      <Icon name="lock" size={26} />
                    </span>
                    <p className="mt-3 text-base font-extrabold">Practice locked</p>
                    <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                      Finish the video step first, then practise here before the exam.
                    </p>
                    <button type="button" onClick={() => setStep(1)} className={`${primaryBtn} mt-4`}>
                      Go to Video step
                    </button>
                  </div>
                ) : (
                  <>
                    {topic.practiceTasks.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[14px] font-extrabold">
                            {progress.practiceDone.length} of {topic.practiceTasks.length} tasks
                            done
                          </p>
                          {progress.practiceCompleted ? (
                            <Chip>All done — exam unlocked ✓</Chip>
                          ) : (
                            <Chip tone="gold">Finish all to unlock the exam</Chip>
                          )}
                        </div>
                        <div className="mt-2">
                          <ProgressBar
                            percent={
                              (progress.practiceDone.length / topic.practiceTasks.length) * 100
                            }
                          />
                        </div>
                        <div className="mt-4 space-y-4">
                          {topic.practiceTasks.map((task, ti) => {
                            const done = progress.practiceDone.includes(task.id);
                            return (
                              <article
                                key={task.id}
                                className={`rounded-[20px] border p-4 sm:p-5 ${
                                  done ? "border-teal/45 bg-teal/[0.06]" : "border-line-2 bg-card"
                                }`}
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-extrabold ${
                                      done
                                        ? "bg-teal text-[#03211c]"
                                        : "bg-[rgba(148,190,233,0.14)] text-muted"
                                    }`}
                                  >
                                    {done ? <Icon name="check" size={15} /> : ti + 1}
                                  </span>
                                  <h3 className="min-w-0 flex-1 truncate text-[15.5px] font-extrabold">
                                    {task.title}
                                  </h3>
                                  <Chip tone={task.type === "bug" ? "gold" : "grey"}>
                                    {task.type === "bug" ? "Fix the bug" : "Write code"}
                                  </Chip>
                                  {done && <Chip>Done ✓</Chip>}
                                </div>
                                <p className="mt-2.5 whitespace-pre-wrap text-[14px] leading-relaxed text-[#e6eefb]">
                                  {task.prompt}
                                </p>
                                <label
                                  htmlFor={`task-code-${task.id}`}
                                  className="mb-1.5 mt-3.5 block text-sm font-bold"
                                >
                                  Your HTML
                                </label>
                                <textarea
                                  id={`task-code-${task.id}`}
                                  value={taskCode[task.id] ?? task.starterCode}
                                  onChange={(e) =>
                                    setTaskCode({ ...taskCode, [task.id]: e.target.value })
                                  }
                                  rows={7}
                                  spellCheck={false}
                                  className="w-full resize-y rounded-2xl border border-line-2 bg-[#050f1f] px-4 py-3 font-mono text-[13px] leading-relaxed text-[#dbeafe] placeholder:text-faint"
                                />
                                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                                  <button
                                    type="button"
                                    disabled={taskBusy === task.id}
                                    onClick={() => checkTask(task.id)}
                                    className={primaryBtn}
                                  >
                                    {taskBusy === task.id
                                      ? "Checking…"
                                      : done
                                        ? "Check again"
                                        : "Check my code"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTaskCode({ ...taskCode, [task.id]: task.starterCode })
                                    }
                                    className={ghostBtn}
                                  >
                                    <Icon name="refresh" size={15} /> Reset
                                  </button>
                                  {task.hint && !done && (
                                    <button
                                      type="button"
                                      aria-expanded={hintShown.has(task.id)}
                                      onClick={() =>
                                        setHintShown((prev) => {
                                          const next = new Set(prev);
                                          if (next.has(task.id)) next.delete(task.id);
                                          else next.add(task.id);
                                          return next;
                                        })
                                      }
                                      className={ghostBtn}
                                    >
                                      <Icon name="bulb" size={15} /> Hint
                                    </button>
                                  )}
                                </div>
                                {task.hint && hintShown.has(task.id) && (
                                  <p className="mt-3 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-[13.5px] leading-relaxed text-[#fdeec9]">
                                    {task.hint}
                                  </p>
                                )}
                                {taskFeedback[task.id] && (
                                  <p
                                    className={`mt-3 rounded-2xl border px-4 py-3 text-[13.5px] font-semibold leading-relaxed ${
                                      done
                                        ? "border-teal/40 bg-teal/10 text-teal"
                                        : "border-gold/45 bg-gold/10 text-[#fdeec9]"
                                    }`}
                                    role="status"
                                  >
                                    {taskFeedback[task.id]}
                                  </p>
                                )}
                                <p className="mb-1.5 mt-4 text-sm font-bold">Preview</p>
                                {/* sandbox="" — no scripts, no same-origin */}
                                <iframe
                                  title={`${task.title} preview`}
                                  sandbox=""
                                  srcDoc={taskCode[task.id] ?? task.starterCode}
                                  className="h-44 w-full rounded-2xl border border-line-2 bg-white"
                                />
                              </article>
                            );
                          })}
                        </div>
                        {progress.practiceCompleted && (
                          <button
                            type="button"
                            onClick={() => setStep(3)}
                            className={`${primaryBtn} mt-5 w-full sm:w-auto`}
                          >
                            All practice done — go to exam →
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="rounded-[20px] border border-line bg-card p-5 text-center">
                        <p className="text-base font-extrabold">No practice tasks for this topic</p>
                        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                          Use the free playground below to experiment, then take the exam when you
                          feel ready.
                        </p>
                        <button
                          type="button"
                          onClick={() => setStep(3)}
                          className={`${primaryBtn} mt-4`}
                        >
                          Go to exam →
                        </button>
                      </div>
                    )}

                {/* Practice mini-editor */}
                {topic.practice && (
                  <section
                    className="mt-7 rounded-[20px] border border-line-2 bg-card p-4 sm:p-5"
                    aria-label="Practice"
                  >
                    <p className="text-[11px] font-extrabold tracking-[0.16em] text-gold">
                      TRY IT YOURSELF
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-[14.5px] leading-relaxed text-[#e6eefb]">
                      {topic.practice.prompt}
                    </p>
                    <label
                      htmlFor="practice-code"
                      className="mb-1.5 mt-4 block text-sm font-bold"
                    >
                      Your HTML
                    </label>
                    <textarea
                      id="practice-code"
                      value={practiceCode}
                      onChange={(e) => setPracticeCode(e.target.value)}
                      rows={8}
                      spellCheck={false}
                      className="w-full resize-y rounded-2xl border border-line-2 bg-[#050f1f] px-4 py-3 font-mono text-[13px] leading-relaxed text-[#dbeafe] placeholder:text-faint"
                      placeholder="<h1>Hello</h1>"
                    />
                    <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPracticeCode(topic.practice?.starterCode || "")}
                        className={ghostBtn}
                      >
                        <Icon name="refresh" size={16} /> Reset code
                      </button>
                      <span className="text-[12px] font-semibold text-faint">
                        Preview updates as you type. Scripts are disabled in the preview.
                      </span>
                    </div>
                    <p className="mb-1.5 mt-4 text-sm font-bold">Preview</p>
                    {/* sandbox="" — no scripts, no same-origin: HTML/CSS only */}
                    <iframe
                      title="Practice preview"
                      sandbox=""
                      srcDoc={practiceCode}
                      className="h-56 w-full rounded-2xl border border-line-2 bg-white"
                    />
                  </section>
                )}

                  </>
                )}
              </section>
            )}

            {/* ---------- Step 3: Exam ---------- */}
            {step === 3 && (
              <section className="mt-5" aria-label="Topic exam" data-protected>
                {!progress.videoCompleted || !practiceGateOpen ? (
                  <div className="rounded-[20px] border border-dashed border-line-2 bg-card/60 p-6 text-center">
                    <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[rgba(148,190,233,0.12)] text-muted">
                      <Icon name="lock" size={26} />
                    </span>
                    <p className="mt-3 text-base font-extrabold">Exam locked</p>
                    <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                      {!progress.videoCompleted
                        ? "Finish the video step first — the exam only asks about this topic's lesson."
                        : `Finish all practice tasks first (${progress.practiceDone.length} of ${topic.practiceTasks.length} done) — then the exam unlocks.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep(progress.videoCompleted ? 2 : 1)}
                      className={`${primaryBtn} mt-4`}
                    >
                      {progress.videoCompleted ? "Go to Practice step" : "Go to Video step"}
                    </button>
                  </div>
                ) : result ? (
                  <ExamResult
                    result={result}
                    exam={exam}
                    trackSlug={trackSlug}
                    cooldownLeft={cooldownLeft}
                    busy={examBusy}
                    onRetry={startExam}
                    onCheatSheet={() => setStep(4)}
                    hasVideo={Boolean(topic.hasVideo && topic.youtubeId)}
                    onReviewVideo={reviewVideoAt}
                  />
                ) : exam ? (
                  <div className="rounded-[20px] border border-line-2 bg-card p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2 text-[13px] font-extrabold">
                      <span className="inline-flex items-center gap-1.5 text-muted">
                        <Icon name="target" size={16} /> Pass mark {exam.passMark}%
                      </span>
                      <span
                        className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${
                          examLeft !== null && examLeft <= 60
                            ? "bg-rose/15 text-rose"
                            : "bg-[rgba(148,190,233,0.12)] text-muted"
                        }`}
                        role="timer"
                        aria-label={examLeft !== null ? `Time left ${formatClock(examLeft)}` : undefined}
                      >
                        <Icon name="clock" size={15} />
                        {examLeft !== null ? formatClock(examLeft) : formatClock(exam.durationSec)}
                      </span>
                    </div>

                    {tabSwitches > 0 && (
                      <p
                        className="mt-3.5 flex items-start gap-2 rounded-2xl border border-gold/45 bg-gold/10 px-4 py-3 text-[13px] font-semibold leading-relaxed text-[#fdeec9]"
                        role="alert"
                      >
                        <Icon name="eye" size={17} className="mt-0.5 shrink-0 text-gold" />
                        You left this tab {tabSwitches} {tabSwitches === 1 ? "time" : "times"}{" "}
                        during the exam. Tab switches are recorded with your attempt — please stay
                        on this page.
                      </p>
                    )}

                    <div className="mt-4">
                      <div className="flex justify-between text-[12.5px] font-bold text-muted">
                        <span>
                          Question {Math.min(currentQ + 1, exam.questions.length)} of{" "}
                          {exam.questions.length}
                        </span>
                        <span>
                          {Object.keys(answers).length} answered
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <ProgressBar
                          percent={
                            exam.questions.length
                              ? (Object.keys(answers).length / exam.questions.length) * 100
                              : 0
                          }
                        />
                      </div>
                    </div>

                    {exam.questions[currentQ] && (
                      <fieldset className="mt-5 select-none">
                        <legend className="text-[16.5px] font-extrabold leading-snug">
                          {exam.questions[currentQ].q}
                        </legend>
                        <div className="mt-3.5 space-y-2.5">
                          {exam.questions[currentQ].options.map((option, oi) => {
                            const qid = exam.questions[currentQ].id;
                            const selected = answers[qid] === oi;
                            return (
                              <button
                                key={oi}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setAnswers({ ...answers, [qid]: oi })}
                                className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[14.5px] font-semibold transition active:scale-[0.99] ${
                                  selected
                                    ? "border-teal bg-teal/15 text-ink"
                                    : "border-line-2 bg-navy/60 text-muted hover:text-ink"
                                }`}
                              >
                                <span
                                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12.5px] font-extrabold ${
                                    selected
                                      ? "bg-teal text-[#03211c]"
                                      : "bg-[rgba(148,190,233,0.14)] text-muted"
                                  }`}
                                >
                                  {String.fromCharCode(65 + oi)}
                                </span>
                                {option}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}

                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={currentQ === 0}
                        onClick={() => setCurrentQ((q) => Math.max(0, q - 1))}
                        className={ghostBtn}
                      >
                        ← Previous
                      </button>
                      {currentQ < exam.questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentQ((q) => Math.min(exam.questions.length - 1, q + 1))
                          }
                          className={`${primaryBtn} ml-auto`}
                        >
                          Next question →
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            examBusy || Object.keys(answers).length < exam.questions.length
                          }
                          onClick={() => void submitExam()}
                          className={`${primaryBtn} ml-auto`}
                        >
                          {examBusy
                            ? "Submitting…"
                            : Object.keys(answers).length < exam.questions.length
                              ? `Answer all ${exam.questions.length} to submit`
                              : "Submit exam"}
                        </button>
                      )}
                    </div>
                    {examError && (
                      <p className="mt-3 text-[13px] font-semibold text-rose" role="alert">
                        {examError}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-[20px] border border-line-2 bg-card p-5 sm:p-6">
                    <p className="text-[11px] font-extrabold tracking-[0.16em] text-gold">
                      PROVE IT
                    </p>
                    <h2 className="mt-1.5 text-[19px] font-extrabold">
                      {progress.examPassed
                        ? "You already passed this exam ✓"
                        : "Ready for the exam?"}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      Timed multiple-choice questions from this topic only. Pass to unlock your
                      personal cheat sheet
                      {progress.bestScore !== undefined
                        ? ` — your best score so far is ${progress.bestScore}%.`
                        : "."}{" "}
                      Stay on this tab during the exam; tab switches are recorded.
                    </p>
                    {cooldownLeft > 0 && !progress.examPassed ? (
                      <p
                        className="mt-4 flex items-center gap-2 rounded-2xl border border-gold/45 bg-gold/10 px-4 py-3 text-sm font-bold text-[#fdeec9]"
                        role="status"
                      >
                        <Icon name="clock" size={17} className="shrink-0 text-gold" />
                        Cooldown — you can retry in {formatClock(cooldownLeft)}. Rewatch the
                        lesson meanwhile.
                      </p>
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={examBusy || (cooldownLeft > 0 && !progress.examPassed)}
                        onClick={startExam}
                        className={primaryBtn}
                      >
                        {examBusy
                          ? "Starting…"
                          : progress.examPassed
                            ? "Retake exam"
                            : cooldownLeft > 0
                              ? `Retry in ${formatClock(cooldownLeft)}`
                              : "Start exam"}
                      </button>
                      {progress.examPassed && (
                        <button type="button" onClick={() => setStep(4)} className={ghostBtn}>
                          Open cheat sheet →
                        </button>
                      )}
                    </div>
                    {examError && (
                      <p className="mt-3 text-[13px] font-semibold text-rose" role="alert">
                        {examError}
                      </p>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* ---------- Step 4: Cheat Sheet ---------- */}
            {step === 4 && (
              <section className="mt-5" aria-label="Cheat sheet">
                {!sheetUnlocked ? (
                  <div className="rounded-[20px] border border-dashed border-line-2 bg-card/60 p-6 text-center">
                    <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold/15 text-gold">
                      <Icon name="lock" size={26} />
                    </span>
                    <p className="mt-3 text-base font-extrabold">Cheat sheet locked</p>
                    <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                      Pass this topic&apos;s exam to unlock your personal, watermarked cheat sheet.
                      It is saved inside Kovimera only — earned, not downloaded.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep(progress.videoCompleted ? 3 : 1)}
                      className={`${primaryBtn} mt-4`}
                    >
                      {progress.videoCompleted ? "Go to the exam" : "Start with Video"}
                    </button>
                  </div>
                ) : sheetError && !sheet ? (
                  <ErrorState
                    message={sheetError}
                    onRetry={() => {
                      setSheetError("");
                      sheetLoadTried.current = false;
                      setStep(3);
                      window.setTimeout(() => setStep(4), 0);
                    }}
                  />
                ) : !sheet ? (
                  <Loading label="Loading your cheat sheet…" />
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button type="button" onClick={saveOffline} className={primaryBtn}>
                        <Icon name="bookmark" size={16} />
                        {savedAt ? "Saved offline in app ✓" : "Save offline in app"}
                      </button>
                      <button
                        type="button"
                        onClick={viewPdf}
                        disabled={pdfBusy}
                        className={ghostBtn}
                      >
                        <Icon name="book" size={16} />
                        {pdfBusy ? "Opening PDF…" : "View PDF"}
                      </button>
                      <span className="text-[12px] font-semibold text-faint">
                        Saved inside Kovimera only.
                        {savedAt
                          ? ` Saved ${new Date(savedAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                            })}.`
                          : ""}
                      </span>
                    </div>
                    {sheetOffline && (
                      <p
                        className="mt-3 rounded-2xl border border-gold/45 bg-gold/10 px-4 py-3 text-[13px] font-semibold text-[#fdeec9]"
                        role="status"
                      >
                        You are offline — showing the copy saved inside the app.
                      </p>
                    )}
                    {pdfError && (
                      <p className="mt-3 text-[13px] font-semibold text-rose" role="alert">
                        {pdfError}
                      </p>
                    )}

                    {pdfUrl && (
                      <div className="mt-4 overflow-hidden rounded-[20px] border border-line-2 bg-card">
                        <div className="flex items-center gap-2 px-4 py-2.5 text-[13px] font-extrabold">
                          <Icon name="shield" size={16} className="text-teal" />
                          Your watermarked PDF — view inside Kovimera only
                          <button
                            type="button"
                            onClick={closePdf}
                            aria-label="Close PDF"
                            className="ml-auto grid h-9 w-9 place-items-center rounded-full border border-line-2 text-muted active:scale-95"
                          >
                            <Icon name="x" size={16} />
                          </button>
                        </div>
                        <iframe
                          title="Cheat sheet PDF"
                          src={pdfUrl}
                          className="h-[70dvh] w-full bg-white"
                        />
                      </div>
                    )}

                    {/* Print deterrent: this notice prints instead of the sheet */}
                    <p className="print-only-notice">
                      This cheat sheet is protected and saved inside Kovimera only. Open it in the
                      app to read it.
                    </p>

                    <article
                      data-protected
                      className={`protected-content relative mt-4 overflow-hidden rounded-[20px] border border-line-2 bg-card p-5 select-none sm:p-6 ${
                        away ? "blur-md" : ""
                      }`}
                      aria-label={sheet.title}
                    >
                      {/* Repeated watermark (deterrent) */}
                      <div
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                        aria-hidden="true"
                      >
                        {Array.from({ length: 8 }).map((_, i) => (
                          <span
                            key={i}
                            className="absolute whitespace-nowrap text-[13px] font-extrabold text-white/[0.07]"
                            style={{
                              left: `${(i % 2) * 46 - 4}%`,
                              top: `${Math.floor(i / 2) * 26 + 4}%`,
                              transform: "rotate(-18deg)",
                            }}
                          >
                            {watermarkText}
                            {sheet.watermark.date ? ` · ${sheet.watermark.date}` : ""}
                          </span>
                        ))}
                      </div>
                      <div className="relative">
                        <p className="text-[11px] font-extrabold tracking-[0.16em] text-gold">
                          YOUR CHEAT SHEET · EARNED ✓
                        </p>
                        <h2 className="mt-1.5 text-[20px] font-extrabold leading-tight">
                          {sheet.title}
                        </h2>
                        <p className="mt-1 text-[12.5px] font-semibold text-faint">
                          Issued to {sheet.watermark.name}
                          {sheet.watermark.email ? ` · ${sheet.watermark.email}` : ""}
                          {sheet.watermark.date ? ` · ${sheet.watermark.date}` : ""}
                          {sheet.verifyCode ? ` · Verify: ${sheet.verifyCode}` : ""}
                        </p>
                        {sheet.sections.map((section, si) => (
                          <div key={si} className="mt-5">
                            <h3 className="flex items-center gap-2.5 text-[15.5px] font-extrabold">
                              <span className="grid h-[25px] w-[25px] shrink-0 place-items-center rounded-[8px] bg-teal/15 text-[12px] font-extrabold text-teal">
                                {si + 1}
                              </span>
                              {section.heading}
                            </h3>
                            <ul className="mt-2 space-y-1.5 pl-1">
                              {section.items.map((item, ii) => (
                                <li
                                  key={ii}
                                  className="flex gap-2 text-[14px] leading-relaxed text-[#d7e4f5]"
                                >
                                  <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-teal" />
                                  <span className="whitespace-pre-wrap">{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        {sheet.code && (
                          <pre className="mt-5 overflow-x-auto rounded-2xl border border-line-2 bg-[#050f1f] p-4 font-mono text-[12.8px] leading-[1.7] text-[#dbeafe]">
                            {sheet.code}
                          </pre>
                        )}
                      </div>
                    </article>
                  </>
                )}
              </section>
            )}

            {/* ---------- Step 5: Revision ---------- */}
            {step === 5 && (
              <section className="mt-5" aria-label="Revision">
                {!progress.examPassed ? (
                  <div className="rounded-[20px] border border-dashed border-line-2 bg-card/60 p-6 text-center">
                    <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[rgba(148,190,233,0.12)] text-muted">
                      <Icon name="refresh" size={26} />
                    </span>
                    <p className="mt-3 text-base font-extrabold">Revision starts after you pass</p>
                    <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                      Once you pass this topic&apos;s exam, Kovimera schedules short revision
                      quizzes (after 1, 3, 7 and 30 days) so you never forget it.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep(progress.videoCompleted ? 3 : 1)}
                      className={`${primaryBtn} mt-4`}
                    >
                      {progress.videoCompleted ? "Go to the exam" : "Start with Video"}
                    </button>
                  </div>
                ) : revResult ? (
                  <div
                    className={`rounded-[20px] border p-5 text-center sm:p-6 ${
                      revResult.passed ? "border-teal/50 bg-teal/10" : "border-gold/45 bg-gold/10"
                    }`}
                    role="status"
                  >
                    <span
                      className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${
                        revResult.passed
                          ? "bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
                          : "bg-gold/20 text-gold"
                      }`}
                    >
                      <Icon name={revResult.passed ? "check" : "refresh"} size={30} />
                    </span>
                    <p className="mt-3 text-[19px] font-extrabold">
                      {revResult.passed ? "Revision passed — memory locked in ✓" : "Revision done — keep it fresh"}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      Score <b className="text-ink">{revResult.score}%</b>
                      {revResult.stage !== undefined ? ` · Stage ${revResult.stage}` : ""}
                      {revResult.nextDueAt
                        ? ` · Next revision ${new Date(revResult.nextDueAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}`
                        : ""}
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                      <Link href="/tech" className={primaryBtn}>
                        Back to Tech Tracks
                      </Link>
                      <button type="button" onClick={() => setStep(4)} className={ghostBtn}>
                        Open cheat sheet
                      </button>
                    </div>
                  </div>
                ) : revAttempt ? (
                  <div className="rounded-[20px] border border-line-2 bg-card p-4 sm:p-5" data-protected>
                    <div className="flex justify-between text-[12.5px] font-bold text-muted">
                      <span>
                        Revision question {Math.min(revCurrent + 1, revAttempt.questions.length)}{" "}
                        of {revAttempt.questions.length}
                        {revAttempt.stage !== undefined ? ` · Stage ${revAttempt.stage}` : ""}
                      </span>
                      <span>{Object.keys(revAnswers).length} answered</span>
                    </div>
                    <div className="mt-1.5">
                      <ProgressBar
                        percent={
                          revAttempt.questions.length
                            ? (Object.keys(revAnswers).length / revAttempt.questions.length) * 100
                            : 0
                        }
                      />
                    </div>
                    {revAttempt.questions[revCurrent] && (
                      <fieldset className="mt-5 select-none">
                        <legend className="text-[16.5px] font-extrabold leading-snug">
                          {revAttempt.questions[revCurrent].q}
                        </legend>
                        <div className="mt-3.5 space-y-2.5">
                          {revAttempt.questions[revCurrent].options.map((option, oi) => {
                            const qid = revAttempt.questions[revCurrent].id;
                            const selected = revAnswers[qid] === oi;
                            return (
                              <button
                                key={oi}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setRevAnswers({ ...revAnswers, [qid]: oi })}
                                className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[14.5px] font-semibold transition active:scale-[0.99] ${
                                  selected
                                    ? "border-teal bg-teal/15 text-ink"
                                    : "border-line-2 bg-navy/60 text-muted hover:text-ink"
                                }`}
                              >
                                <span
                                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12.5px] font-extrabold ${
                                    selected
                                      ? "bg-teal text-[#03211c]"
                                      : "bg-[rgba(148,190,233,0.14)] text-muted"
                                  }`}
                                >
                                  {String.fromCharCode(65 + oi)}
                                </span>
                                {option}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={revCurrent === 0}
                        onClick={() => setRevCurrent((q) => Math.max(0, q - 1))}
                        className={ghostBtn}
                      >
                        ← Previous
                      </button>
                      {revCurrent < revAttempt.questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRevCurrent((q) => Math.min(revAttempt.questions.length - 1, q + 1))
                          }
                          className={`${primaryBtn} ml-auto`}
                        >
                          Next question →
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            revBusy ||
                            Object.keys(revAnswers).length < revAttempt.questions.length
                          }
                          onClick={submitRevision}
                          className={`${primaryBtn} ml-auto`}
                        >
                          {revBusy ? "Submitting…" : "Submit revision"}
                        </button>
                      )}
                    </div>
                    {revError && (
                      <p className="mt-3 text-[13px] font-semibold text-rose" role="alert">
                        {revError}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-[20px] border border-line-2 bg-card p-5 sm:p-6">
                    <p className="text-[11px] font-extrabold tracking-[0.16em] text-gold">
                      SPACED REVISION · 1 · 3 · 7 · 30 DAYS
                    </p>
                    <h2 className="mt-1.5 text-[19px] font-extrabold">Keep this topic forever</h2>
                    {revision === null ? (
                      <p className="mt-2 text-sm text-muted">Loading your revision schedule…</p>
                    ) : (
                      <>
                        <p className="mt-2 text-sm leading-relaxed text-muted">
                          {(() => {
                            const dueItem = revision.due.find((i) => i.topicSlug === slug);
                            const upcomingItem = revision.upcoming.find(
                              (i) => i.topicSlug === slug,
                            );
                            if (dueItem)
                              return `Revision is due now${dueItem.stage !== undefined ? ` (stage ${dueItem.stage})` : ""} — a few quick questions keep this topic in long-term memory.`;
                            if (upcomingItem?.dueAt)
                              return `Next revision for this topic: ${new Date(upcomingItem.dueAt).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}${upcomingItem.stage !== undefined ? ` (stage ${upcomingItem.stage})` : ""}. We will remind you when it is due.`;
                            return "Your revision schedule for this topic will appear here. Short quizzes after 1, 3, 7 and 30 days keep it in long-term memory.";
                          })()}
                        </p>
                        {revision.due.some((i) => i.topicSlug === slug) && (
                          <button
                            type="button"
                            disabled={revBusy}
                            onClick={startRevision}
                            className={`${primaryBtn} mt-4`}
                          >
                            <Icon name="refresh" size={16} />
                            {revBusy ? "Starting…" : "Start revision quiz"}
                          </button>
                        )}
                        {revision.dueCount > 0 && (
                          <p className="mt-3.5 text-[13px] font-semibold text-muted">
                            {revision.dueCount}{" "}
                            {revision.dueCount === 1 ? "topic is" : "topics are"} due for revision
                            across your tracks — see them on the{" "}
                            <Link href="/tech" className="font-extrabold text-teal underline">
                              Tech Tracks page
                            </Link>
                            .
                          </p>
                        )}
                      </>
                    )}
                    {revError && (
                      <p className="mt-3 text-[13px] font-semibold text-rose" role="alert">
                        {revError}
                      </p>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        ) : null}
      </div>

      {/* Away overlay: shown when the learner returns after leaving the tab */}
      {away && data && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-[rgba(4,11,22,0.72)] p-5 backdrop-blur-md"
          role="alertdialog"
          aria-label="Paused because you left this tab"
        >
          <div className="pop-in w-full max-w-sm rounded-[22px] border border-line-2 bg-card p-6 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold/15 text-gold">
              <Icon name="eye" size={26} />
            </span>
            <p className="mt-3 text-base font-extrabold">Paused — you left this tab</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Protected content was blurred and the video paused while you were away.
              {exam && !result
                ? " This tab switch was recorded with your exam attempt."
                : ""}
            </p>
            <button type="button" onClick={() => setAway(false)} className={`${primaryBtn} mt-4 w-full`}>
              I&apos;m back — resume
            </button>
          </div>
        </div>
      )}

      {toast && (
        <p
          className="pop-in fixed bottom-24 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-line-2 bg-card-2 px-4 py-2.5 text-[13px] font-extrabold shadow-lg lg:bottom-8"
          role="status"
        >
          {toast}
        </p>
      )}
    </AppShell>
  );
}

function LessonBody({ topic }: { topic: TechTopicPage["topic"] }) {
  const sections = [
    { title: "What is it?", body: topic.lesson.what },
    { title: "Why does it matter?", body: topic.lesson.why },
    { title: "How do you use it?", body: topic.lesson.how },
  ].filter((s) => s.body);
  if (sections.length === 0 && !topic.lesson.codeExample) return null;
  return (
    <div>
      {sections.map((section, i) => (
        <section key={section.title} className="mt-6">
          <h2 className="flex items-center gap-2.5 text-[16.5px] font-extrabold">
            <span className="grid h-[27px] w-[27px] shrink-0 place-items-center rounded-[9px] bg-teal/15 text-[13px] font-extrabold text-teal">
              {i + 1}
            </span>
            {section.title}
          </h2>
          {section.body.split(/\n{2,}/).map((para, j) => (
            <p
              key={j}
              className="mt-2.5 whitespace-pre-wrap text-[14.5px] leading-[1.65] text-[#d7e4f5]"
            >
              {para}
            </p>
          ))}
        </section>
      ))}
      {topic.lesson.codeExample && (
        <div className="mt-5 overflow-hidden rounded-2xl border border-line-2 bg-[#050f1f]">
          <div className="flex items-center gap-2 bg-[rgba(148,190,233,0.08)] px-3.5 py-2 text-xs font-bold text-muted">
            <Icon name="code" size={16} /> example
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[12.8px] leading-[1.7] text-[#dbeafe]">
            {topic.lesson.codeExample}
          </pre>
        </div>
      )}
    </div>
  );
}

function ExamResult({
  result,
  exam,
  trackSlug,
  cooldownLeft,
  busy,
  onRetry,
  onCheatSheet,
  hasVideo,
  onReviewVideo,
}: {
  result: ExamSubmitResult;
  exam: ExamStart | null;
  trackSlug: string;
  cooldownLeft: number;
  busy: boolean;
  onRetry: () => void;
  onCheatSheet: () => void;
  hasVideo: boolean;
  onReviewVideo: (sec?: number) => void;
}) {
  const questionById = new Map((exam?.questions || []).map((q) => [q.id, q]));
  return (
    <div>
      <div
        className={`rounded-[20px] border p-5 text-center sm:p-6 ${
          result.passed ? "border-teal/50 bg-teal/10" : "border-rose/40 bg-rose/10"
        }`}
        role="status"
      >
        <span
          className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${
            result.passed
              ? "bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
              : "bg-rose/20 text-rose"
          }`}
        >
          <Icon name={result.passed ? "trophy" : "refresh"} size={30} />
        </span>
        <p className="mt-3 text-[20px] font-extrabold">
          {result.passed ? "You passed — topic proven! 🎉" : "Not yet — almost there"}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Score <b className="text-ink">{result.score}%</b> · Pass mark {result.passMark}%
          {result.passed
            ? " · Your cheat sheet is unlocked."
            : cooldownLeft > 0
              ? ` · You can retry in ${formatClock(cooldownLeft)}.`
              : " · Review the explanations below, then retry."}
        </p>
        {result.certificateCode && (
          <p className="mt-2 text-[13px] font-bold text-muted">
            Certificate code: <span className="text-gold">{result.certificateCode}</span>{" "}
            <Link
              href={`/verify/${encodeURIComponent(result.certificateCode)}`}
              className="font-extrabold text-teal underline"
            >
              Verify
            </Link>
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          {result.passed && (
            <button type="button" onClick={onCheatSheet} className={primaryBtn}>
              <Icon name="book" size={16} /> Open my cheat sheet
            </button>
          )}
          {result.passed && result.nextTopicSlug && (
            <Link href={`/tech/${trackSlug}/${result.nextTopicSlug}`} className={ghostBtn}>
              Next topic <Icon name="arrowRight" size={16} />
            </Link>
          )}
          {!result.passed && (
            <button
              type="button"
              disabled={busy || cooldownLeft > 0}
              onClick={onRetry}
              className={primaryBtn}
            >
              {busy
                ? "Starting…"
                : cooldownLeft > 0
                  ? `Retry in ${formatClock(cooldownLeft)}`
                  : "Retry exam"}
            </button>
          )}
        </div>
      </div>

      {result.weakAreas.length > 0 && (
        <div className="mt-5 rounded-[20px] border border-gold/45 bg-gold/[0.07] p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-[15.5px] font-extrabold">
            <Icon name="target" size={18} className="text-gold" /> Weak areas to review
          </h3>
          <ul className="mt-3 space-y-2.5">
            {result.weakAreas.map((area) => (
              <li
                key={area.tag}
                className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-card px-4 py-3"
              >
                <span className="min-w-0 flex-1 text-[14px] font-extrabold">
                  {area.tag}
                  <span className="ml-2 text-[12px] font-bold text-faint">
                    {area.count} {area.count === 1 ? "question" : "questions"} missed
                  </span>
                </span>
                {hasVideo && area.videoTimestampSec !== undefined ? (
                  <button
                    type="button"
                    onClick={() => onReviewVideo(area.videoTimestampSec)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal/45 bg-teal/10 px-3.5 py-2 text-[13px] font-extrabold text-teal active:scale-95"
                  >
                    <Icon name="play" size={14} filled /> Review video at{" "}
                    {formatClock(area.videoTimestampSec)}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onReviewVideo(undefined)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal/45 bg-teal/10 px-3.5 py-2 text-[13px] font-extrabold text-teal active:scale-95"
                  >
                    <Icon name="book" size={14} /> Review the lesson
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!result.passed && (
            <p className="mt-3.5 text-[13px] leading-relaxed text-muted">
              Your wrong answers were saved to your{" "}
              <Link href="/notebook" className="font-extrabold text-teal underline">
                Mistake Notebook
              </Link>{" "}
              — revise them there before retrying.
            </p>
          )}
        </div>
      )}

      {result.results.length > 0 && (
        <div className="mt-5 space-y-3 select-none">
          <h3 className="text-[16px] font-extrabold">Review your answers</h3>
          {result.results.map((r, i) => {
            const q = questionById.get(r.id);
            return (
              <div
                key={r.id || i}
                className={`rounded-2xl border p-4 ${
                  r.correct ? "border-teal/40 bg-card" : "border-rose/40 bg-card"
                }`}
              >
                <p className="flex items-start gap-2.5 text-[14.5px] font-extrabold leading-snug">
                  <span
                    className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                      r.correct ? "bg-teal/20 text-teal" : "bg-rose/20 text-rose"
                    }`}
                  >
                    <Icon name={r.correct ? "check" : "x"} size={13} />
                  </span>
                  {q?.q || `Question ${i + 1}`}
                </p>
                {q && r.chosen !== undefined && (
                  <p className="mt-2 pl-9 text-[13.5px] text-muted">
                    Your answer:{" "}
                    <b className={r.correct ? "text-teal" : "text-rose"}>
                      {q.options[r.chosen] ?? "—"}
                    </b>
                  </p>
                )}
                {q && !r.correct && r.answer !== undefined && (
                  <p className="mt-1 pl-9 text-[13.5px] text-muted">
                    Correct answer: <b className="text-teal">{q.options[r.answer] ?? "—"}</b>
                  </p>
                )}
                {r.explain && (
                  <p className="mt-1.5 whitespace-pre-wrap pl-9 text-[13.5px] leading-relaxed text-[#d7e4f5]">
                    {r.explain}
                  </p>
                )}
                {!r.correct && hasVideo && r.videoTimestampSec !== undefined && (
                  <p className="mt-2 pl-9">
                    <button
                      type="button"
                      onClick={() => onReviewVideo(r.videoTimestampSec)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-teal/45 bg-teal/10 px-3 py-1.5 text-[12.5px] font-extrabold text-teal active:scale-95"
                    >
                      <Icon name="play" size={12} filled /> Review video at{" "}
                      {formatClock(r.videoTimestampSec)}
                    </button>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
