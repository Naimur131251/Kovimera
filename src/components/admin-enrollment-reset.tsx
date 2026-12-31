"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { enrollments, type EnrollmentState } from "@/lib/enrollments";
import { Chip, SectionLabel, ghostBtn, inputClass } from "@/components/ui";

/**
 * Admin-only escape hatch for the 2-slot rule: learners cannot drop an
 * unfinished course/technology themselves, but an admin can reset one
 * selection (enrollment + its progress) to free the slot.
 */
export function AdminEnrollmentReset() {
  const [username, setUsername] = useState("");
  const [state, setState] = useState<EnrollmentState | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function lookup() {
    if (!username.trim()) return;
    setBusy(true);
    setNote("");
    try {
      setState(await enrollments.adminGet(username.trim().toLowerCase()));
    } catch (e) {
      setState(null);
      setNote(e instanceof ApiError ? e.message : "Could not load enrollments.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SectionLabel className="mt-9">Learning slots · admin only</SectionLabel>
      <div className="mt-2.5 rounded-[20px] border border-gold/40 bg-card p-4">
        <p className="text-sm leading-relaxed text-muted">
          Learners can have at most 2 active selections (courses + technologies together) and
          cannot drop one themselves. If someone is truly stuck, reset a selection here — this
          removes the enrollment <b>and clears its progress</b> so the slot frees.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label htmlFor="slot-username" className="mb-1.5 block text-[13px] font-bold">
              Username
            </label>
            <input
              id="slot-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. maya"
              className={inputClass}
            />
          </div>
          <button type="button" disabled={busy} onClick={lookup} className={ghostBtn}>
            {busy ? "Loading…" : "View slots"}
          </button>
        </div>
        {note && (
          <p className="mt-3 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-semibold" role="status">
            {note}
          </p>
        )}
        {state && (
          <div className="mt-4">
            <Chip tone={state.full ? "gold" : "grey"}>
              Active learning {state.activeCount}/{state.maxActive}
            </Chip>
            {state.active.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No active selections.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {state.active.map((s) => (
                  <li
                    key={`${s.kind}:${s.key}`}
                    className="flex flex-wrap items-center gap-2 rounded-2xl border border-line px-3.5 py-2.5"
                  >
                    <span className="min-w-0 flex-1 text-sm font-bold">
                      {s.title}{" "}
                      <span className="font-semibold text-muted">
                        ({s.kind} · {s.done}/{s.total})
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      className="min-h-10 rounded-xl border border-rose/50 px-3.5 py-2 text-[13px] font-extrabold text-rose transition active:scale-95"
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `Reset ${s.title} for ${username}? Its progress will be cleared and the slot freed.`,
                          )
                        )
                          return;
                        setBusy(true);
                        try {
                          setState(
                            await enrollments.adminReset(
                              username.trim().toLowerCase(),
                              s.kind,
                              s.key,
                            ),
                          );
                          setNote(`${s.title} reset — the slot is free now.`);
                        } catch (e) {
                          setNote(
                            e instanceof ApiError ? e.message : "Reset failed. Please try again.",
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Reset selection
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </>
  );
}
