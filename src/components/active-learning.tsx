"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import {
  enrollments,
  type EnrollmentState,
  type Selection,
  type SelectionKind,
} from "@/lib/enrollments";
import { Chip, primaryBtn } from "@/components/ui";
import { Icon } from "@/components/icons";

/** "Active learning 1/2" bar shown on Learn + Tech pages (My Learning). */
export function ActiveLearningBar({ state }: { state: EnrollmentState | null }) {
  if (!state) return null;
  return (
    <section
      className="mt-4 rounded-[20px] border border-line bg-card p-4"
      aria-label="My active learning"
    >
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-[15px]">My learning</b>
        {state.unlimited ? (
          <Chip tone="gold">Staff · no locks</Chip>
        ) : (
          <Chip tone={state.full ? "gold" : "grey"}>
            Active learning {state.activeCount}/{state.maxActive}
          </Chip>
        )}
        {state.completed.length > 0 && (
          <Chip tone="grey">{state.completed.length} completed ✓</Chip>
        )}
      </div>
      {state.active.length > 0 ? (
        <ul className="mt-2.5 space-y-1.5">
          {state.active.map((s) => (
            <li key={`${s.kind}:${s.key}`} className="flex items-center gap-2 text-[13.5px]">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal/15 text-teal">
                <Icon name="play" size={12} filled />
              </span>
              <span className="min-w-0 flex-1 truncate font-bold">{s.title}</span>
              <span className="shrink-0 text-xs font-bold text-muted">
                {s.kind === "course" ? "Course" : "Technology"} · {s.done}/{s.total} · {s.percent}%
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13.5px] text-muted">
          Nothing active yet — start a course or a technology below.
        </p>
      )}
      {state.unlimited ? (
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
          Staff account — open any course or technology, no slot limit and no topic locks.
        </p>
      ) : (
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
          You can learn at most <b className="text-ink">2 things at a time</b>. Courses and
          technologies count together — <b className="text-ink">1 course + 1 technology also
          fills both slots</b>. Finish one to free a slot, then start the next.
        </p>
      )}
    </section>
  );
}

/**
 * Start / Continue / Completed / Locked button for one course or technology.
 * `continueHref` is where Continue goes; when locked-full it explains instead.
 */
export function StartSelectionButton({
  kind,
  selection,
  state,
  continueHref,
  onChanged,
  onMessage,
}: {
  kind: SelectionKind;
  selection: Selection | null;
  state: EnrollmentState | null;
  continueHref?: string;
  onChanged: (next: EnrollmentState | null) => void;
  onMessage: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!selection || !state) return null;

  if (selection.completed) {
    return (
      <span className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-2.5 text-sm font-extrabold text-teal">
        <Icon name="check" size={16} /> Completed ✓
      </span>
    );
  }
  if (selection.active) {
    return continueHref ? (
      <a href={continueHref} className={primaryBtn}>
        Continue <Icon name="arrowRight" size={16} />
      </a>
    ) : (
      <span className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-teal/40 bg-teal/10 px-4 py-2.5 text-sm font-extrabold text-teal">
        <Icon name="play" size={14} filled /> Active · slot in use
      </span>
    );
  }
  if (state.unlimited && continueHref) {
    return (
      <a href={continueHref} className={primaryBtn}>
        Open <Icon name="arrowRight" size={16} />
      </a>
    );
  }
  if (state.full) {
    return (
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-gold/45 bg-gold/10 px-4 py-2.5 text-sm font-extrabold text-gold transition active:scale-95"
        onClick={() =>
          onMessage(
            `Your 2 learning slots are full (${state.active.map((a) => a.title).join(" + ")}). ` +
              `Courses and technologies count together — 1 course + 1 technology is also 2. ` +
              `Finish one first, then you can start ${selection.title}.`,
          )
        }
        aria-label={`${selection.title} is locked until you finish an active course or technology`}
      >
        <Icon name="lock" size={15} /> Locked — finish one first
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      className={primaryBtn}
      onClick={async () => {
        setBusy(true);
        try {
          const next = await enrollments.start(kind, selection.key);
          onChanged(next);
          onMessage(
            `${selection.title} started — it now uses 1 of your 2 learning slots. Finish it to free the slot.`,
          );
        } catch (e) {
          onMessage(
            e instanceof ApiError ? e.message : "Could not start. Please try again.",
          );
          enrollments.get().then(onChanged).catch(() => undefined);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Starting…" : `Start ${kind === "course" ? "course" : "technology"}`}
      <Icon name="arrowRight" size={16} />
    </button>
  );
}
