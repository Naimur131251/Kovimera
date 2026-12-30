"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Mission } from "@/lib/types";
import { Icon } from "./icons";
import { ProgressBar } from "./ui";

/** Full Daily Mission checklist: tap a task to go do it. */
export function MissionCard() {
  const [mission, setMission] = useState<Mission | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api
      .mission()
      .then((m) => {
        setMission(m);
        setError("");
      })
      .catch((e: unknown) =>
        setError(e instanceof ApiError ? e.message : "Could not load today's mission."),
      );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error && !mission) {
    return (
      <section className="mt-3 rounded-[22px] border border-rose/40 bg-rose/10 p-5" aria-label="Daily mission">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-rose">Daily mission</p>
        <p className="mt-1.5 text-sm text-muted">{error}</p>
        <button onClick={load} className="mt-2 text-sm font-extrabold text-teal underline">
          Try again
        </button>
      </section>
    );
  }

  if (!mission) {
    return (
      <section className="mt-3 animate-pulse rounded-[22px] border border-line bg-card p-5" aria-label="Daily mission loading">
        <div className="h-3 w-28 rounded bg-card-2" />
        <div className="mt-3 h-5 w-3/4 rounded bg-card-2" />
        <div className="mt-4 space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 rounded-2xl bg-card-2" />
          ))}
        </div>
      </section>
    );
  }

  const total = mission.tasks.length;
  const done = mission.completedCount;
  const allDone = total > 0 && done >= total;
  const percent = mission.totalXp > 0 ? (mission.earnedXp / mission.totalXp) * 100 : 0;

  return (
    <section
      className="relative mt-3 overflow-hidden rounded-[22px] border border-gold/45 p-5"
      style={{ background: "linear-gradient(135deg,#3a2a05,#1c2a12 55%,#0e2242)" }}
      aria-label="Daily mission"
    >
      <div
        className="pointer-events-none absolute -right-9 -top-9 h-32 w-32 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(251,191,36,0.35), transparent 68%)" }}
      />
      <div className="relative flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold">
            <Icon name="target" size={16} /> Daily mission
          </p>
          <h2 className="mt-1.5 text-[19px] font-extrabold leading-snug">
            {allDone ? "Mission complete — brilliant day!" : "Small steps, proven daily"}
          </h2>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[26px] font-extrabold leading-none text-gold">
            {done}
            <span className="text-[16px] text-gold/60">/{total}</span>
          </p>
          <p className="mt-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#d8e4f5]/70">
            tasks done
          </p>
        </div>
      </div>

      <div className="relative mt-3.5 flex items-center gap-3">
        <div className="flex-1">
          <ProgressBar percent={percent} gold />
        </div>
        <span className="whitespace-nowrap text-[12.5px] font-extrabold text-gold">
          {mission.earnedXp} / {mission.totalXp} XP
        </span>
      </div>

      {total === 0 ? (
        <p className="relative mt-4 rounded-2xl bg-navy/50 px-4 py-3 text-sm text-[#d8e4f5]">
          No tasks today — enjoy a free learning day in{" "}
          <Link href="/learn" className="font-extrabold text-teal underline">
            Learn
          </Link>
          .
        </p>
      ) : (
        <ul className="relative mt-4 space-y-2">
          {mission.tasks.map((task) => (
            <li key={task.id}>
              <Link
                href={task.href || "/home"}
                aria-label={`${task.label}${task.done ? " (done)" : ""}, ${task.xp} XP`}
                className={`flex min-h-12 items-center gap-3 rounded-2xl border px-3.5 py-2.5 transition active:scale-[0.99] ${
                  task.done
                    ? "border-teal/40 bg-teal/10"
                    : "border-line-2 bg-navy/55 hover:border-gold/50"
                }`}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${
                    task.done
                      ? "border-teal bg-teal text-[#03211c]"
                      : "border-line-2 text-transparent"
                  }`}
                  aria-hidden="true"
                >
                  <Icon name="check" size={15} className="[stroke-width:3.2]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-[14.5px] font-extrabold ${
                      task.done ? "text-muted line-through decoration-teal/60" : ""
                    }`}
                  >
                    {task.label}
                  </span>
                  {task.description && (
                    <span className="block truncate text-[12px] font-semibold text-[#d8e4f5]/75">
                      {task.description}
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-extrabold ${
                    task.done ? "bg-teal/20 text-teal" : "bg-gold/15 text-gold"
                  }`}
                >
                  +{task.xp} XP
                </span>
                {!task.done && <Icon name="chevron" size={17} className="shrink-0 text-faint" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
