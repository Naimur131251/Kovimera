"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Concept, LearnData } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AppShell, MobileTopBar } from "@/components/shell";
import { Chip, EmptyState, ErrorState, Loading, Logo, ProgressBar, SectionLabel } from "@/components/ui";
import { courseKeyOf, enrollments, selectionOf, type EnrollmentState } from "@/lib/enrollments";
import { ActiveLearningBar, StartSelectionButton } from "@/components/active-learning";

export default function LearnPage() {
  const [data, setData] = useState<LearnData | null>(null);
  const [error, setError] = useState("");
  const [lockedNote, setLockedNote] = useState("");
  const [track, setTrack] = useState<string | null>(null);
  const [revisionDue, setRevisionDue] = useState(0);
  const [slots, setSlots] = useState<EnrollmentState | null>(null);

  const load = useCallback(() => {
    api
      .learn()
      .then(setData)
      .catch((e: unknown) =>
        setError(e instanceof ApiError ? e.message : "Could not load your path. Please try again."),
      );
  }, []);

  useEffect(() => {
    load();
    api.revision().then((r) => setRevisionDue(r.dueCount)).catch(() => undefined);
    enrollments.get().then(setSlots).catch(() => setSlots(null));
  }, [load]);

  const tracks = useMemo(() => {
    const names: string[] = [];
    (data?.levels || []).forEach((g) => {
      const name = g.track || g.concepts.find((c) => c.track)?.track;
      if (name && !names.includes(name)) names.push(name);
    });
    return names;
  }, [data]);
  const activeTrack = track && tracks.includes(track) ? track : tracks[0] || null;
  const visibleLevels = useMemo(
    () =>
      (data?.levels || []).filter((g) => {
        if (!activeTrack) return true;
        const name = g.track || g.concepts.find((c) => c.track)?.track;
        return !name || name === activeTrack;
      }),
    [data, activeTrack],
  );
  const trackConcepts = visibleLevels.flatMap((g) => g.concepts);
  const trackProven = trackConcepts.filter((c) => c.status === "done").length;
  const trackPercent = trackConcepts.length
    ? Math.round((trackProven / trackConcepts.length) * 100)
    : (data?.progressPercent ?? 0);
  const continueConcept =
    trackConcepts.find((c) => c.status === "current") || data?.continueConcept || null;
  const courseSelection = activeTrack
    ? selectionOf(slots, "course", courseKeyOf(activeTrack))
    : null;
  const courseOpen = Boolean(
    slots?.unlimited || (courseSelection && (courseSelection.active || courseSelection.completed)),
  );

  return (
    <AppShell>
      <MobileTopBar />
      <div className="fade-up">
        <header>
          <h1 className="text-[25px] font-extrabold tracking-tight">Your path</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            One concept at a time. Prove each step before you climb.
          </p>
        </header>

        {data === null && !error ? (
          <Loading label="Loading your concept map…" />
        ) : error ? (
          <div className="mt-5">
            <ErrorState message={error} onRetry={() => { setError(""); setData(null); load(); }} />
          </div>
        ) : data ? (
          <>
            {/* Stats */}
            <div className="mt-5 flex gap-2">
              <StatPill icon="flame" iconClass="text-[#fb923c]" value={String(data.streak)} label="Day streak" />
              <StatPill icon="zap" iconClass="text-gold" value={data.xp.toLocaleString()} label="Total XP" />
              <StatPill icon="trophy" iconClass="text-teal" value={`Level ${data.level}`} label={data.trackTitle} />
            </div>

            <ActiveLearningBar state={slots} />

            {/* Track tabs */}
            {tracks.length > 1 && (
              <div className="mt-4 flex gap-2" role="tablist" aria-label="Learning track">
                {tracks.map((name) => (
                  <button
                    key={name}
                    role="tab"
                    aria-selected={activeTrack === name}
                    onClick={() => setTrack(name)}
                    className={`min-h-11 flex-1 rounded-2xl border px-3 py-2.5 text-[13.5px] font-extrabold transition active:scale-95 ${
                      activeTrack === name
                        ? "border-teal bg-teal text-[#03211c]"
                        : "border-line bg-card text-muted hover:text-ink"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}

            {/* Revision due banner */}
            {revisionDue > 0 && (
              <Link
                href="/revision"
                className="mt-3.5 flex min-h-14 items-center gap-3 rounded-[20px] border border-gold/45 bg-gold/10 px-4 py-3 transition active:scale-[0.99]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-gold/20 text-gold">
                  <Icon name="refresh" size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-extrabold">
                    {revisionDue} {revisionDue === 1 ? "concept" : "concepts"} due for revision
                  </span>
                  <span className="block text-[12.5px] font-semibold text-muted">
                    Two minutes now keeps them in memory for weeks.
                  </span>
                </span>
                <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-rose px-1.5 text-[12px] font-extrabold text-white">
                  {revisionDue}
                </span>
                <Icon name="chevron" size={18} className="shrink-0 text-faint" />
              </Link>
            )}

            {/* Track progress */}
            <section
              className="mt-3.5 rounded-[22px] border border-line-2 p-5"
              style={{ background: "linear-gradient(140deg,#12315e,#0c2c4a)" }}
              aria-label="Track progress"
            >
              <div className="flex items-center gap-3">
                <Logo size={40} />
                <div className="min-w-0">
                  <h2 className="break-words text-[17.5px] font-extrabold leading-snug">{activeTrack || data.trackTitle}</h2>
                  <p className="line-clamp-2 break-words text-[13px] leading-snug text-muted">
                    {data.trackSubtitle || "Suggested track · Beginner → Pro"}
                  </p>
                </div>
                <span className="ml-auto text-[22px] font-extrabold text-teal">
                  {trackPercent}%
                </span>
              </div>
              <div className="mt-4">
                <ProgressBar percent={trackPercent} />
              </div>
              <div className="mt-2.5 flex justify-between text-xs font-bold text-muted">
                <span>
                  {trackConcepts.length ? trackProven : data.provenCount} of {trackConcepts.length || data.totalCount} concepts proven
                </span>
                <span>Level {data.level}</span>
              </div>
              <div className="mt-4">
                <StartSelectionButton
                  kind="course"
                  selection={courseSelection}
                  state={slots}
                  continueHref={continueConcept ? `/lesson/${continueConcept.slug}` : undefined}
                  onChanged={setSlots}
                  onMessage={setLockedNote}
                />
                {courseSelection && !courseOpen && (
                  <p className="mt-2 text-[12.5px] font-semibold text-muted">
                    Browsing is free — lessons open after you start this course. It will use
                    1 of your 2 learning slots until you finish it.
                  </p>
                )}
              </div>
            </section>

            {/* Continue */}
            {continueConcept && courseOpen && (
              <Link
                href={`/lesson/${continueConcept.slug}`}
                className="mt-3.5 flex items-center gap-3.5 rounded-[20px] border border-teal/40 bg-card p-4 transition hover:border-teal/70 active:scale-[0.99]"
              >
                <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal to-teal-dark text-[#03211c] shadow-[0_8px_22px_rgba(45,212,191,0.35)]">
                  <Icon name="play" size={24} filled className="ml-0.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-extrabold tracking-[0.14em] text-teal">
                    CONTINUE LEARNING
                  </span>
                  <span className="mt-0.5 block truncate text-[16.5px] font-extrabold">
                    {continueConcept.title}
                  </span>
                  <span className="block truncate text-[12.5px] text-muted">
                    Level {continueConcept.level}
                    {continueConcept.minutes ? ` · ${continueConcept.minutes} min` : ""}
                    {continueConcept.xp ? ` · +${continueConcept.xp} XP` : ""} · Quiz included
                  </span>
                </span>
                <Icon name="chevron" size={20} className="shrink-0 text-faint" />
              </Link>
            )}

            {/* Phase 5: technology tracks (HTML first) */}
            <Link
              href="/tech"
              className="mt-3.5 flex items-center gap-3.5 rounded-[20px] border border-gold/40 bg-card p-4 transition hover:border-gold/70 active:scale-[0.99]"
            >
              <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[16px] bg-gradient-to-br from-[#b45309] to-[#db2777] font-mono text-[15px] font-extrabold text-white">
                {"</>"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-extrabold tracking-[0.14em] text-gold">
                  TECH TRACKS · NEW
                </span>
                <span className="mt-0.5 block truncate text-[16.5px] font-extrabold">
                  HTML Track — watch, pass the exam, earn the cheat sheet
                </span>
                <span className="block truncate text-[12.5px] text-muted">
                  Topic by topic, with a verified cheat sheet for every topic you prove.
                </span>
              </span>
              <Icon name="chevron" size={20} className="shrink-0 text-faint" />
            </Link>

            {lockedNote && (
              <p className="mt-4 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-semibold text-[#fdeec9]" role="status">
                {lockedNote}
              </p>
            )}

            <SectionLabel className="mt-7">Concept map{activeTrack ? ` · ${activeTrack}` : ""}</SectionLabel>
            {/* Concept map */}
            {visibleLevels.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  title="No concepts yet"
                  body="Your track is being prepared. Check back soon — or explore what other learners are building."
                  action={
                    <Link
                      href="/explore"
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-5 py-3 text-sm font-extrabold text-[#03211c] active:scale-95"
                    >
                      Explore <Icon name="arrowRight" size={16} />
                    </Link>
                  }
                />
              </div>
            ) : (
              visibleLevels.map((group) => {
                const allDone = group.concepts.length > 0 && group.concepts.every((c) => c.status === "done");
                const hasCurrent = group.concepts.some((c) => c.status === "current");
                const allLocked = group.concepts.length > 0 && group.concepts.every((c) => c.status === "locked");
                return (
                  <section key={`${group.track || activeTrack || ""}-${group.level}`} aria-label={`Level ${group.level}: ${group.title}`}>
                    <div className="mb-1 mt-6 flex items-center gap-2.5">
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-extrabold tracking-wide ${
                          hasCurrent
                            ? "border-gold/45 bg-gold/15 text-gold"
                            : allLocked
                              ? "border-line bg-[rgba(148,190,233,0.1)] text-faint"
                              : "border-[#38bdf8]/35 bg-[#38bdf8]/15 text-[#38bdf8]"
                        }`}
                      >
                        LEVEL {group.level}
                      </span>
                      <h3 className="text-[15px] font-extrabold">{group.title}</h3>
                      <span className="ml-auto text-xs font-bold text-faint">
                        {allDone ? "Complete ✓" : hasCurrent ? "You are here" : allLocked ? "Locked" : ""}
                      </span>
                    </div>
                    <div>
                      {group.concepts.map((concept, index) => (
                        <ConceptNode
                          key={concept.id}
                          concept={concept}
                          gated={!courseOpen}
                          isLast={index === group.concepts.length - 1}
                          onLocked={() =>
                            setLockedNote(
                              courseOpen
                                ? `“${concept.title}” unlocks after you prove the concept before it. One step at a time — you are close.`
                                : slots?.full
                                  ? `Your 2 learning slots are full (${slots.active.map((a) => a.title).join(" + ")}). Finish one active course or technology first — 1 course + 1 technology also counts as 2.`
                                  : `Start ${activeTrack || "this course"} first — it uses 1 of your 2 learning slots, and its lessons open right away.`,
                            )
                          }
                        />
                      ))}
                    </div>
                  </section>
                );
              })
            )}

            {/* Weekly goal */}
            {data.weeklyXp && data.weeklyXp.length > 0 && (
              <section className="mt-7 rounded-[20px] border border-line bg-card p-5" aria-label="Weekly goal">
                <div className="flex items-center gap-2.5">
                  <Icon name="flame" size={22} className="text-[#fb923c]" />
                  <b className="text-[17px]">Weekly goal</b>
                  <span className="text-[13px] text-muted">
                    {data.weeklyXp.reduce((a, b) => a + b, 0)} XP this week
                  </span>
                </div>
                <div className="mt-4 flex h-[86px] items-end gap-2.5" aria-hidden="true">
                  {data.weeklyXp.slice(0, 7).map((xp, i) => {
                    const max = Math.max(...data.weeklyXp!, 1);
                    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
                    const isToday = i === data.weeklyXp!.length - 1;
                    return (
                      <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <div
                          className={`w-full max-w-[30px] rounded-t-md ${
                            isToday
                              ? "bg-gradient-to-b from-gold to-gold/35"
                              : "bg-gradient-to-b from-teal to-teal/30"
                          }`}
                          style={{ height: `${Math.max(8, (xp / max) * 100)}%` }}
                        />
                        <span className="text-[10.5px] font-bold text-faint">
                          {isToday ? "Today" : days[i]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

function StatPill({
  icon,
  iconClass,
  value,
  label,
}: {
  icon: "flame" | "zap" | "trophy";
  iconClass: string;
  value: string;
  label: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-2xl border border-line bg-card px-2 py-3">
      <Icon name={icon} size={22} className={`${iconClass} shrink-0`} />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[15px] font-extrabold">{value}</span>
        <span className="block truncate text-[10px] font-bold uppercase tracking-wider text-faint">{label}</span>
      </span>
    </div>
  );
}

function ConceptNode({
  concept,
  isLast,
  gated,
  onLocked,
}: {
  concept: Concept;
  isLast: boolean;
  gated?: boolean;
  onLocked: () => void;
}) {
  const locked = concept.status === "locked" || Boolean(gated && concept.status !== "done");
  const inner = (
    <>
      {!isLast && (
        <span
          className={`absolute bottom-[-6px] left-[26px] top-[54px] w-[3px] rounded ${
            concept.status === "done"
              ? "bg-gradient-to-b from-teal to-teal/35"
              : "bg-[rgba(148,190,233,0.18)]"
          }`}
          aria-hidden="true"
        />
      )}
      <span
        className={`relative z-10 grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full border-2 ${
          concept.status === "done"
            ? "border-teal bg-gradient-to-br from-teal to-teal-dark text-[#03211c]"
            : concept.status === "current"
              ? "pulse-ring border-gold bg-gradient-to-br from-[#fcd34d] to-gold-dark text-[#2b1a00]"
              : "border-line-2 bg-card-2 text-faint"
        }`}
      >
        <Icon
          name={concept.status === "done" ? "check" : concept.status === "current" ? "play" : "lock"}
          size={20}
          filled={concept.status === "current"}
          className={concept.status === "current" ? "ml-0.5" : ""}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] font-extrabold ${locked ? "text-faint" : ""}`}>
          {concept.title}
        </span>
        {concept.subtitle && (
          <span className="block truncate text-[12.5px] text-muted">{concept.subtitle}</span>
        )}
      </span>
      {concept.status === "done" && concept.score !== undefined && <Chip>{concept.score}%</Chip>}
      {concept.status === "current" && !gated && <Chip tone="gold">Start →</Chip>}
      {gated && concept.status !== "done" && <Chip tone="grey">Locked</Chip>}
    </>
  );

  const className =
    "relative flex w-full items-center gap-3.5 rounded-2xl py-2.5 pl-1 pr-2 text-left transition hover:bg-card/70 active:scale-[0.99]";

  if (locked) {
    return (
      <button type="button" onClick={onLocked} className={className} aria-label={`${concept.title} (locked)`}>
        {inner}
      </button>
    );
  }
  return (
    <Link href={`/lesson/${concept.slug}`} className={className}>
      {inner}
    </Link>
  );
}
