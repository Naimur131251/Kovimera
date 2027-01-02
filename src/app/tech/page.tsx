"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api";
import {
  tech,
  type ExamQuestion,
  type TechProject,
  type TechRevision,
  type TechTopicSummary,
  type TechTrack,
} from "@/lib/tech";
import { Icon } from "@/components/icons";
import { enrollments, selectionOf, type EnrollmentState } from "@/lib/enrollments";
import { ActiveLearningBar, StartSelectionButton } from "@/components/active-learning";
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

/**
 * Phase 5 — Technology tracks. HTML is the first track; every topic is
 * Video → Practice → Exam → Cheat Sheet → Revision, with module mini
 * projects and a final project. Draft topics never reach this page (the
 * server filters them), and a track with no published topics yet shows a
 * coming-soon state instead of an empty map.
 */
export default function TechPage() {
  const [tracks, setTracks] = useState<TechTrack[] | null>(null);
  const [error, setError] = useState("");
  const [lockedNote, setLockedNote] = useState("");
  const [revision, setRevision] = useState<TechRevision | null>(null);
  const [projectsByTrack, setProjectsByTrack] = useState<Record<string, TechProject[]>>({});
  const [expandedTrack, setExpandedTrack] = useState<string | null>(null);
  const [slots, setSlots] = useState<EnrollmentState | null>(null);

  const load = useCallback(() => {
    tech
      .tracks()
      .then(setTracks)
      .catch((e: unknown) =>
        setError(
          e instanceof ApiError ? e.message : "Could not load tech tracks. Please try again.",
        ),
      );
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    tech.revision().then(setRevision).catch(() => setRevision(null));
    enrollments.get().then(setSlots).catch(() => setSlots(null));
  }, []);

  useEffect(() => {
    if (!tracks) return;
    let cancelled = false;
    Promise.allSettled(tracks.map((t) => tech.projects(t.slug))).then((results) => {
      if (cancelled) return;
      const map: Record<string, TechProject[]> = {};
      results.forEach((r, i) => {
        map[tracks[i].slug] = r.status === "fulfilled" ? r.value : [];
      });
      setProjectsByTrack(map);
    });
    return () => {
      cancelled = true;
    };
  }, [tracks]);

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <header>
          <h1 className="text-[25px] font-extrabold tracking-tight">Tech Tracks</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            Master one technology topic by topic: video, practice, exam, your personal cheat
            sheet, then revision so you never forget.
          </p>
        </header>

        <ActiveLearningBar state={slots} />

        {revision && revision.dueCount > 0 && (
          <RevisionSection revision={revision} onDone={() => tech.revision().then(setRevision).catch(() => undefined)} />
        )}

        {tracks === null && !error ? (
          <Loading label="Loading tech tracks…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState
              message={error}
              onRetry={() => {
                setError("");
                setTracks(null);
                load();
              }}
            />
          </div>
        ) : tracks && tracks.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              title="Tracks are coming soon"
              body="The first technology track is being prepared. Meanwhile, keep climbing your concept map."
              action={
                <Link
                  href="/learn"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 text-sm font-extrabold text-[#03211c] active:scale-95"
                >
                  Open your path <Icon name="arrowRight" size={16} />
                </Link>
              }
            />
          </div>
        ) : (
          tracks?.map((track) => (
            <section key={track.slug} className="mt-6" aria-label={`${track.name} track`}>
              {/* Track card */}
              <div
                className="rounded-[22px] border border-line-2 p-5"
                style={{ background: "linear-gradient(140deg,#12315e,#0c2c4a)" }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedTrack((prev) => (prev === track.slug ? null : track.slug))
                  }
                  aria-expanded={expandedTrack === track.slug}
                  aria-label={`${track.name} Track details`}
                  className="flex w-full items-center gap-3.5 rounded-2xl text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-[0.99]"
                >
                  <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[16px] bg-gradient-to-br from-[#b45309] to-[#db2777] font-mono text-[15px] font-extrabold text-white">
                    {track.slug === "html" ? "</>" : track.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-[18px] font-extrabold leading-snug">
                      {track.name} Track
                    </span>
                    <span className="block break-words text-[13px] leading-relaxed text-muted">
                      {track.description || "Watch · Exam · Cheat sheet, one topic at a time"}
                    </span>
                    <span className="mt-1 block text-[12px] font-extrabold text-teal">
                      {expandedTrack === track.slug ? "Hide track details" : "Tap for track details"}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[22px] font-extrabold text-teal">{track.percent}%</span>
                    <Icon
                      name="chevron"
                      size={18}
                      className={`text-muted transition-transform ${expandedTrack === track.slug ? "rotate-90" : ""}`}
                    />
                  </span>
                </button>
                {expandedTrack === track.slug && (
                  <div className="pop-in mt-4 rounded-2xl border border-line bg-navy/50 p-4">
                    <p className="break-words text-[13.5px] leading-relaxed text-[#d8e4f5]">
                      {track.description || "Watch · Exam · Cheat sheet, one topic at a time"}
                    </p>
                    {track.modules.length > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {track.modules.map((mod) => (
                          <li
                            key={mod.title}
                            className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-muted"
                          >
                            <span className="min-w-0 flex-1 break-words text-ink">{mod.title}</span>
                            <Chip tone="grey">
                              {mod.topics.filter((t) => t.status === "passed").length}/
                              {mod.topics.length} proven
                            </Chip>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-[13px] font-semibold text-muted">
                        Topics for this track are being prepared.
                      </p>
                    )}
                    {(() => {
                      const nextTopic = track.modules
                        .flatMap((mod) => mod.topics)
                        .find((t) => t.status === "current");
                      const sel = selectionOf(slots, "technology", track.slug);
                      return nextTopic && sel && (sel.active || sel.completed || slots?.unlimited) ? (
                        <Link
                          href={`/tech/${track.slug}/${nextTopic.slug}`}
                          className={`${primaryBtn} mt-4`}
                        >
                          Continue: {nextTopic.title} <Icon name="arrowRight" size={16} />
                        </Link>
                      ) : null;
                    })()}
                  </div>
                )}
                <div className="mt-4">
                  <ProgressBar percent={track.percent} />
                </div>
                <div className="mt-2.5 flex justify-between text-xs font-bold text-muted">
                  <span>
                    {track.passedCount} of {track.totalTopics} topics proven
                  </span>
                  <span>{track.percent === 100 && track.totalTopics > 0 ? "Track complete ✓" : "Keep going"}</span>
                </div>
                <div className="mt-4">
                  <StartSelectionButton
                    kind="technology"
                    selection={selectionOf(slots, "technology", track.slug)}
                    state={slots}
                    continueHref={(() => {
                      const nextTopic = track.modules.flatMap((m) => m.topics).find((t) => t.status === "current");
                      return nextTopic ? `/tech/${track.slug}/${nextTopic.slug}` : undefined;
                    })()}
                    onChanged={setSlots}
                    onMessage={setLockedNote}
                  />
                  {(() => {
                    const sel = selectionOf(slots, "technology", track.slug);
                    return sel && !sel.active && !sel.completed && !slots?.unlimited ? (
                      <p className="mt-2 text-[12.5px] font-semibold text-muted">
                        Browsing is free — topics open after you start this technology. It will
                        use 1 of your 2 learning slots until you finish it.
                      </p>
                    ) : null;
                  })()}
                </div>
              </div>

              {lockedNote && (
                <p
                  className="mt-4 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-semibold text-[#fdeec9]"
                  role="status"
                >
                  {lockedNote}
                </p>
              )}

              {track.totalTopics === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title={`${track.name} topics are coming soon`}
                    body="This track is being prepared by the Kovimera team. Topics will appear here as soon as they are published."
                  />
                </div>
              ) : (
                track.modules.map((mod) => (
                  <div key={mod.title}>
                    <SectionLabel className="mt-7">{mod.title}</SectionLabel>
                    <div className="mt-2">
                      {mod.topics.map((topic, index) => (
                        <TopicNode
                          key={topic.slug}
                          trackSlug={track.slug}
                          topic={topic}
                          gated={(() => {
                            const sel = selectionOf(slots, "technology", track.slug);
                            return Boolean(sel && !sel.active && !sel.completed && !slots?.unlimited);
                          })()}
                          isLast={index === mod.topics.length - 1}
                          onLocked={() => {
                            const sel = selectionOf(slots, "technology", track.slug);
                            setLockedNote(
                              sel && !sel.active && !sel.completed
                                ? slots?.full
                                  ? `Your 2 learning slots are full (${slots.active.map((a) => a.title).join(" + ")}). Finish one active course or technology first — 1 course + 1 technology also counts as 2.`
                                  : `Start the ${track.name} Track first — it uses 1 of your 2 learning slots, and its topics open right away.`
                                : `“${topic.title}” unlocks after you pass the topic before it. One step at a time — you are close.`,
                            );
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))
              )}

              {(projectsByTrack[track.slug] || []).length > 0 && (
                <>
                  <SectionLabel className="mt-8">Projects · build real proof</SectionLabel>
                  <div className="mt-2.5 space-y-3.5">
                    {(projectsByTrack[track.slug] || []).map((project) => (
                      <ProjectCard
                        key={project.id}
                        trackSlug={track.slug}
                        project={project}
                        onSubmitted={(updated) =>
                          setProjectsByTrack((prev) => ({
                            ...prev,
                            [track.slug]: (prev[track.slug] || []).map((item) =>
                              item.id === project.id
                                ? { ...item, mySubmission: updated || item.mySubmission }
                                : item,
                            ),
                          }))
                        }
                      />
                    ))}
                  </div>
                </>
              )}
            </section>
          ))
        )}
      </div>
    </AppShell>
  );
}

function TopicNode({
  trackSlug,
  topic,
  isLast,
  gated,
  onLocked,
}: {
  trackSlug: string;
  topic: TechTopicSummary;
  isLast: boolean;
  gated?: boolean;
  onLocked: () => void;
}) {
  const locked = topic.status === "locked" || Boolean(gated && topic.status !== "passed");
  const inner = (
    <>
      {!isLast && (
        <span
          className={`absolute bottom-[-6px] left-[26px] top-[54px] w-[3px] rounded ${
            topic.status === "passed"
              ? "bg-gradient-to-b from-teal to-teal/35"
              : "bg-[rgba(148,190,233,0.18)]"
          }`}
          aria-hidden="true"
        />
      )}
      <span
        className={`relative z-10 grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full border-2 ${
          topic.status === "passed"
            ? "border-teal bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
            : topic.status === "current"
              ? "pulse-ring border-gold bg-gradient-to-br from-[#fcd34d] to-gold-dark text-[#2b1a00]"
              : "border-line-2 bg-card-2 text-faint"
        }`}
      >
        <Icon
          name={topic.status === "passed" ? "check" : locked ? "lock" : "play"}
          size={20}
          filled={!locked && topic.status === "current"}
          className={topic.status === "current" ? "ml-0.5" : ""}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] font-extrabold ${locked ? "text-faint" : ""}`}>
          {topic.title}
        </span>
        <span className="block truncate text-[12.5px] text-muted">
          {topic.summary ||
            (topic.status === "passed"
              ? "Proven — cheat sheet unlocked"
              : topic.status === "current"
                ? "Video → practice → exam"
                : "Locked")}
          {topic.minutes ? ` · ${topic.minutes} min` : ""}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {topic.hasVideo && (
          <Chip tone="grey">
            <Icon name="video" size={12} /> Video
          </Chip>
        )}
        {topic.draft ? (
          <Chip tone="gold">Draft · staff</Chip>
        ) : topic.status === "passed" && topic.bestScore !== undefined ? (
          <Chip>{topic.bestScore}%</Chip>
        ) : topic.status === "current" ? (
          <Chip tone="gold">Start →</Chip>
        ) : null}
      </span>
    </>
  );

  const className =
    "relative flex w-full items-center gap-3.5 rounded-2xl py-2.5 pl-1 pr-2 text-left transition hover:bg-card/70 active:scale-[0.99]";

  if (locked) {
    return (
      <button type="button" onClick={onLocked} className={className} aria-label={`${topic.title} (locked)`}>
        {inner}
      </button>
    );
  }
  return (
    <Link href={`/tech/${trackSlug}/${topic.slug}`} className={className}>
      {inner}
    </Link>
  );
}


/** Due revision quizzes (spaced repetition) with an inline quiz. */
function RevisionSection({
  revision,
  onDone,
}: {
  revision: TechRevision;
  onDone: () => void;
}) {
  const [activeSlug, setActiveSlug] = useState("");
  const [attempt, setAttempt] = useState<{
    attemptId: string;
    questions: ExamQuestion[];
    stage?: number;
  } | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [current, setCurrent] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    topicTitle: string;
    score: number;
    passed: boolean;
    nextDueAt?: string;
  } | null>(null);

  async function start(slug: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const started = await tech.revisionStart(slug);
      setActiveSlug(slug);
      setAttempt(started);
      setAnswers({});
      setCurrent(0);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not start revision. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!attempt || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await tech.revisionSubmit(activeSlug, {
        attemptId: attempt.attemptId,
        answers,
      });
      const item = revision.due.find((i) => i.topicSlug === activeSlug);
      setResult({
        topicTitle: item?.topicTitle || "Topic",
        score: res.score,
        passed: res.passed,
        nextDueAt: res.nextDueAt,
      });
      setAttempt(null);
      setActiveSlug("");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not submit revision. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="mt-5 rounded-[20px] border border-gold/45 bg-gold/[0.07] p-4 sm:p-5"
      aria-label="Revision due"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-gold/20 text-gold">
          <Icon name="refresh" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15.5px] font-extrabold">
            {revision.dueCount} {revision.dueCount === 1 ? "topic" : "topics"} due for revision
          </h2>
          <p className="text-[12.5px] font-semibold text-muted">
            Two minutes now keeps them in memory for weeks.
          </p>
        </div>
        <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-rose px-1.5 text-[12px] font-extrabold text-white">
          {revision.dueCount}
        </span>
      </div>

      {result && (
        <p
          className={`mt-3.5 rounded-2xl border px-4 py-3 text-sm font-bold ${
            result.passed
              ? "border-teal/40 bg-teal/10 text-teal"
              : "border-gold/45 bg-gold/10 text-[#fdeec9]"
          }`}
          role="status"
        >
          {result.topicTitle}: {result.score}% —{" "}
          {result.passed ? "revision passed ✓" : "revision done, keep it fresh"}
          {result.nextDueAt
            ? ` · Next revision ${new Date(result.nextDueAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
            : ""}
        </p>
      )}
      {error && (
        <p className="mt-3 text-[13px] font-semibold text-rose" role="alert">
          {error}
        </p>
      )}

      {!attempt && (
        <ul className="mt-3.5 space-y-2">
          {revision.due.map((item) => (
            <li
              key={item.topicSlug}
              className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-card px-4 py-3"
            >
              <span className="min-w-0 flex-1 truncate text-[14px] font-extrabold">
                {item.topicTitle}
                {item.stage !== undefined && (
                  <span className="ml-2 text-[12px] font-bold text-faint">
                    Stage {item.stage}
                  </span>
                )}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => start(item.topicSlug)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-4 py-2 text-[13px] font-extrabold text-[#03211c] active:scale-95 disabled:opacity-60"
              >
                {busy ? "Starting…" : "Revise now"}
              </button>
            </li>
          ))}
        </ul>
      )}

      {attempt && (
        <div className="mt-4 rounded-2xl border border-line-2 bg-card p-4">
          <div className="flex justify-between text-[12.5px] font-bold text-muted">
            <span>
              Question {Math.min(current + 1, attempt.questions.length)} of{" "}
              {attempt.questions.length}
            </span>
            <span>{Object.keys(answers).length} answered</span>
          </div>
          <div className="mt-1.5">
            <ProgressBar
              percent={
                attempt.questions.length
                  ? (Object.keys(answers).length / attempt.questions.length) * 100
                  : 0
              }
            />
          </div>
          {attempt.questions[current] && (
            <fieldset className="mt-4 select-none">
              <legend className="text-[15.5px] font-extrabold leading-snug">
                {attempt.questions[current].q}
              </legend>
              <div className="mt-3 space-y-2">
                {attempt.questions[current].options.map((option, oi) => {
                  const qid = attempt.questions[current].id;
                  const selected = answers[qid] === oi;
                  return (
                    <button
                      key={oi}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setAnswers({ ...answers, [qid]: oi })}
                      className={`flex min-h-11 w-full items-center gap-3 rounded-2xl border px-4 py-2.5 text-left text-[14px] font-semibold transition active:scale-[0.99] ${
                        selected
                          ? "border-teal bg-teal/15 text-ink"
                          : "border-line-2 bg-navy/60 text-muted hover:text-ink"
                      }`}
                    >
                      <span
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-extrabold ${
                          selected ? "bg-teal text-[#03211c]" : "bg-[rgba(148,190,233,0.14)]"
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
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={current === 0}
              onClick={() => setCurrent((q) => Math.max(0, q - 1))}
              className={ghostBtn}
            >
              ← Previous
            </button>
            {current < attempt.questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrent((q) => Math.min(attempt.questions.length - 1, q + 1))}
                className={`${primaryBtn} ml-auto`}
              >
                Next →
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || Object.keys(answers).length < attempt.questions.length}
                onClick={submit}
                className={`${primaryBtn} ml-auto`}
              >
                {busy ? "Submitting…" : "Submit revision"}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** Module mini / final project card with submission form. */
function ProjectCard({
  trackSlug,
  project,
  onSubmitted,
}: {
  trackSlug: string;
  project: TechProject;
  onSubmitted: (submission: TechProject["mySubmission"]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [liveUrl, setLiveUrl] = useState(project.mySubmission?.liveUrl || "");
  const [githubUrl, setGithubUrl] = useState(project.mySubmission?.githubUrl || "");
  const [note, setNote] = useState(project.mySubmission?.note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const state = project.mySubmission?.state;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!liveUrl.trim() && !githubUrl.trim()) {
      setError("Add your live site link or GitHub link so the team can review it.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const submission = await tech.submitProject(trackSlug, project.id, {
        liveUrl: liveUrl.trim(),
        githubUrl: githubUrl.trim(),
        note: note.trim(),
      });
      onSubmitted(
        submission || {
          id: project.mySubmission?.id || "submitted",
          liveUrl: liveUrl.trim(),
          githubUrl: githubUrl.trim(),
          note: note.trim(),
          state: "submitted",
        },
      );
      setDone(true);
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not submit your project. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[20px] border border-line-2 bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-white ${
            project.kind === "final"
              ? "bg-gradient-to-br from-[#b45309] to-gold-dark"
              : "bg-gradient-to-br from-teal-dark to-[#38bdf8]"
          }`}
        >
          <Icon name={project.kind === "final" ? "trophy" : "rocket"} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15.5px] font-extrabold">{project.title}</h3>
          <p className="truncate text-[12px] font-bold text-faint">
            {project.kind === "final" ? "Final project" : "Module mini project"}
            {project.moduleTitle ? ` · ${project.moduleTitle}` : ""}
          </p>
        </div>
        {state && (
          <Chip
            tone={state === "approved" ? "teal" : state === "changes-requested" ? "gold" : "grey"}
          >
            {state === "approved"
              ? "Approved ✓"
              : state === "changes-requested"
                ? "Changes requested"
                : "Submitted · in review"}
          </Chip>
        )}
      </div>
      {project.brief && (
        <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-[#e6eefb]">
          {project.brief}
        </p>
      )}
      {project.requirements.length > 0 && (
        <ul className="mt-2.5 space-y-1.5">
          {project.requirements.map((req, i) => (
            <li key={i} className="flex gap-2 text-[13.5px] leading-relaxed text-muted">
              <Icon name="check" size={15} className="mt-0.5 shrink-0 text-teal" />
              {req}
            </li>
          ))}
        </ul>
      )}
      {project.mySubmission?.feedback && (
        <p className="mt-3 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-[13.5px] leading-relaxed text-[#fdeec9]">
          <b>Team feedback:</b> {project.mySubmission.feedback}
        </p>
      )}
      {done && (
        <p
          className="mt-3 flex items-center gap-2 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-3 text-sm font-bold text-teal"
          role="status"
        >
          <Icon name="check" size={16} /> Project submitted — the team will review it here.
        </p>
      )}

      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={`${primaryBtn} mt-4`}>
          {project.mySubmission ? "Update submission" : "Submit your project"}
        </button>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3 border-t border-line pt-4">
          <div>
            <label htmlFor={`live-${project.id}`} className="mb-1.5 block text-sm font-bold">
              Live site URL
            </label>
            <input
              id={`live-${project.id}`}
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="https://your-project.pages.dev"
              inputMode="url"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`gh-${project.id}`} className="mb-1.5 block text-sm font-bold">
              GitHub URL
            </label>
            <input
              id={`gh-${project.id}`}
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/you/your-project"
              inputMode="url"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`note-${project.id}`} className="mb-1.5 block text-sm font-bold">
              Note for the reviewer (optional)
            </label>
            <textarea
              id={`note-${project.id}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className={`${inputClass} resize-y py-3 leading-relaxed`}
              placeholder="What did you build? What are you proud of?"
            />
          </div>
          {error && (
            <p className="text-[13px] font-semibold text-rose" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? "Submitting…" : "Submit for review"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className={ghostBtn}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
