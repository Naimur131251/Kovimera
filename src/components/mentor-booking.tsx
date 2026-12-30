"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { AvailabilityWindow, Booking, Mentor, MentorSlot } from "@/lib/types";
import { Icon } from "./icons";
import { ConfirmDialog } from "./confirm-dialog";
import { Chip, EmptyState, Loading, SectionLabel, ghostBtn, inputClass, primaryBtn } from "./ui";

const DHAKA = "Asia/Dhaka";

export function formatDhaka(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: DHAKA,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function dhakaDayKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function dhakaDayLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: DHAKA,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(iso));
}

function dhakaTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: DHAKA,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function errorText(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback;
}

/* ---------------- Book a session ---------------- */

export function BookSessionButton({ mentor, onBooked }: { mentor: Mentor; onBooked?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`${primaryBtn} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal`}
      >
        <Icon name="calendar" size={16} /> Book a session
      </button>
      {open && (
        <BookingDialog
          mentor={mentor}
          onClose={() => setOpen(false)}
          onBooked={() => {
            setOpen(false);
            onBooked?.();
          }}
        />
      )}
    </>
  );
}

function BookingDialog({
  mentor,
  onClose,
  onBooked,
}: {
  mentor: Mentor;
  onClose: () => void;
  onBooked: () => void;
}) {
  const titleId = useId();
  const [slots, setSlots] = useState<MentorSlot[] | null>(null);
  const [selected, setSelected] = useState<string>("");
  const [topic, setTopic] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const fetchSlots = useCallback(() => {
    api
      .mentorAvailability(mentor.user.username, 7)
      .then(setSlots)
      .catch((e: unknown) => {
        setSlots([]);
        setError(errorText(e, "Could not load available times. Please try again."));
      });
  }, [mentor.user.username]);

  const load = useCallback(() => {
    setSlots(null);
    setError("");
    fetchSlots();
  }, [fetchSlots]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>("button, input")?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [onClose]);

  async function confirm() {
    if (busy) return;
    if (!selected) {
      setError("Pick a time slot first.");
      return;
    }
    if (!topic.trim()) {
      setError("Tell your mentor what you want to work on — a short topic is enough.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const booking = await api.createBooking({
        mentorUsername: mentor.user.username,
        start: selected,
        topic: topic.trim(),
      });
      setDone(booking);
    } catch (e) {
      setError(errorText(e, "Could not book this session. The slot may have just been taken — pick another time."));
      load();
    } finally {
      setBusy(false);
    }
  }

  const days = new Map<string, MentorSlot[]>();
  for (const slot of slots || []) {
    const key = dhakaDayKey(slot.start);
    days.set(key, [...(days.get(key) || []), slot]);
  }
  const anyAvailable = (slots || []).some((s) => s.available);

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="sheet-up max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[24px] border border-line bg-card p-6 sm:rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[19px] font-extrabold leading-snug">
              Book a session with {mentor.user.name}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              Pick a time in the next 7 days. All times are Bangladesh time (Asia/Dhaka).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-95"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {done ? (
          <div className="pop-in mt-5 rounded-2xl border border-teal/45 bg-teal/10 p-5 text-center" role="status">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-teal to-teal-dark text-[#03211c]">
              <Icon name="check" size={28} className="[stroke-width:3]" />
            </span>
            <p className="mt-3 text-[16.5px] font-extrabold">Session booked!</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {formatDhaka(done.start)} (Bangladesh time)
              {done.topic ? ` · ${done.topic}` : ""}. It now appears under My bookings.
            </p>
            <button type="button" onClick={onBooked} className={`${primaryBtn} mt-4`}>
              Done
            </button>
          </div>
        ) : (
          <>
            {slots === null ? (
              <Loading label="Loading available times…" />
            ) : !anyAvailable ? (
              <div className="mt-5">
                <EmptyState
                  title="No open slots in the next 7 days"
                  body={`${mentor.user.name.split(" ")[0]} has no bookable times right now. You can still ask a question by message.`}
                  action={
                    <Link href={`/messages/${mentor.user.username}`} className={primaryBtn}>
                      <Icon name="message" size={16} /> Ask a question instead
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {[...days.entries()].map(([key, daySlots]) => (
                  <fieldset key={key}>
                    <legend className="text-[13px] font-extrabold">{dhakaDayLabel(daySlots[0].start)}</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {daySlots.map((slot) => {
                        const isSelected = selected === slot.start;
                        return (
                          <button
                            key={slot.start}
                            type="button"
                            disabled={!slot.available}
                            onClick={() => setSelected(slot.start)}
                            aria-pressed={isSelected}
                            aria-label={`${dhakaDayLabel(slot.start)} at ${dhakaTime(slot.start)} Bangladesh time${slot.available ? "" : " (already booked)"}`}
                            className={`min-h-11 rounded-full border px-4 py-2 text-[13.5px] font-extrabold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                              isSelected
                                ? "border-teal bg-teal text-[#03211c]"
                                : "border-line-2 bg-navy/50 text-muted hover:text-ink"
                            }`}
                          >
                            {dhakaTime(slot.start)}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}

            {anyAvailable && (
              <>
                <label className="mt-5 block">
                  <span className="mb-1.5 block text-[13px] font-extrabold">
                    What do you want to work on?
                  </span>
                  <input
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    maxLength={200}
                    placeholder="e.g. Review my React project and plan next steps"
                    className={inputClass}
                  />
                </label>
                {selected && (
                  <p className="mt-3 rounded-xl bg-teal/10 px-3.5 py-2.5 text-[13px] font-bold text-teal" role="status">
                    Selected: {formatDhaka(selected)} (Bangladesh time)
                  </p>
                )}
              </>
            )}

            {error && (
              <p className="mt-4 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
                {error}
              </p>
            )}

            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={onClose} disabled={busy} className={`${ghostBtn} flex-1`}>
                Cancel
              </button>
              {anyAvailable && (
                <button
                  type="button"
                  onClick={confirm}
                  disabled={busy || !selected}
                  className={`${primaryBtn} flex-1`}
                >
                  <Icon name="calendar" size={16} />
                  {busy ? "Booking…" : "Confirm booking"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/* ---------------- My bookings ---------------- */

export function MyBookings({ refreshKey = 0 }: { refreshKey?: number }) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const load = useCallback(() => {
    api
      .myBookings()
      .then((list) => {
        setBookings(list);
        setError("");
      })
      .catch((e: unknown) => {
        setBookings([]);
        setError(errorText(e, "Could not load your bookings."));
      });
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function cancel() {
    if (!toCancel || cancelling) return;
    setCancelling(true);
    setCancelError("");
    try {
      await api.cancelBooking(toCancel.id);
      setBookings((prev) =>
        prev ? prev.map((b) => (b.id === toCancel.id ? { ...b, status: "cancelled" } : b)) : prev,
      );
      setToCancel(null);
    } catch (e) {
      setCancelError(errorText(e, "Could not cancel this booking. Try again."));
    } finally {
      setCancelling(false);
    }
  }

  const [now] = useState(() => Date.now());
  const isCancelled = (b: Booking) => /cancel/i.test(b.status);
  const upcoming = (bookings || [])
    .filter((b) => !isCancelled(b) && new Date(b.end || b.start).getTime() >= now)
    .sort((a, b) => a.start.localeCompare(b.start));
  const past = (bookings || [])
    .filter((b) => !isCancelled(b) && new Date(b.end || b.start).getTime() < now)
    .sort((a, b) => b.start.localeCompare(a.start));
  const cancelled = (bookings || [])
    .filter(isCancelled)
    .sort((a, b) => b.start.localeCompare(a.start));

  function row(booking: Booking, canCancel: boolean) {
    const other =
      booking.role === "mentor" ? booking.learner : booking.mentor;
    const otherLabel = booking.role === "mentor" ? "Learner" : "Mentor";
    return (
      <div
        key={booking.id}
        className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3.5 last:border-b-0"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-teal/15 text-teal">
          <Icon name="calendar" size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-[14.5px] font-extrabold">
            {booking.topic || "Mentor session"}
          </p>
          <p className="text-[12.5px] font-semibold text-faint">
            {formatDhaka(booking.start)} (Bangladesh time) · {otherLabel}:{" "}
            {other.username ? (
              <Link href={`/profile/${other.username}`} className="font-extrabold text-teal">
                {other.name}
              </Link>
            ) : (
              other.name
            )}
          </p>
        </div>
        <Chip tone={isCancelled(booking) ? "grey" : canCancel ? "teal" : "grey"}>
          {isCancelled(booking) ? "Cancelled" : canCancel ? "Upcoming" : "Completed"}
        </Chip>
        {canCancel && (
          <button
            type="button"
            onClick={() => {
              setCancelError("");
              setToCancel(booking);
            }}
            aria-label={`Cancel booking on ${formatDhaka(booking.start)}`}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose/40 bg-rose/10 px-3.5 py-2 text-[13px] font-extrabold text-rose transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose active:scale-95"
          >
            Cancel booking
          </button>
        )}
      </div>
    );
  }

  return (
    <section className="mt-6" aria-label="My bookings">
      <SectionLabel>My bookings</SectionLabel>
      <div className="mt-2.5">
        {bookings === null ? (
          <Loading label="Loading your bookings…" />
        ) : error ? (
          <p className="rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm font-semibold text-rose" role="alert">
            {error}{" "}
            <button type="button" onClick={load} className="font-extrabold underline">
              Try again
            </button>
          </p>
        ) : bookings.length === 0 ? (
          <EmptyState
            title="No bookings yet"
            body="Book a session with a mentor below and it will show up here with its Bangladesh time."
          />
        ) : (
          <div className="space-y-4">
            {upcoming.length > 0 && (
              <div>
                <h3 className="text-[14px] font-extrabold">Upcoming</h3>
                <div className="mt-2 overflow-hidden rounded-[20px] border border-line bg-card">
                  {upcoming.map((b) => row(b, true))}
                </div>
              </div>
            )}
            {past.length > 0 && (
              <div>
                <h3 className="text-[14px] font-extrabold">Past</h3>
                <div className="mt-2 overflow-hidden rounded-[20px] border border-line bg-card">
                  {past.map((b) => row(b, false))}
                </div>
              </div>
            )}
            {cancelled.length > 0 && (
              <div>
                <h3 className="text-[14px] font-extrabold">Cancelled</h3>
                <div className="mt-2 overflow-hidden rounded-[20px] border border-line bg-card">
                  {cancelled.map((b) => row(b, false))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {toCancel && (
        <ConfirmDialog
          title="Cancel this booking?"
          body={`Your session on ${formatDhaka(toCancel.start)} (Bangladesh time) will be cancelled for both of you.`}
          confirmLabel="Cancel booking"
          busy={cancelling}
          error={cancelError}
          onConfirm={cancel}
          onCancel={() => {
            if (!cancelling) setToCancel(null);
          }}
        />
      )}
    </section>
  );
}

/* ---------------- Mentor availability editor ---------------- */

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

function hourLabel(hour: number): string {
  const suffix = hour < 12 ? "AM" : "PM";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:00 ${suffix}`;
}

interface DayDraft {
  enabled: boolean;
  startHour: number;
  endHour: number;
}

export function AvailabilityEditor({ username }: { username: string }) {
  const [days, setDays] = useState<DayDraft[]>(
    WEEKDAYS.map(() => ({ enabled: false, startHour: 18, endHour: 21 })),
  );
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  // There is no "read my windows" endpoint in the contract, so derive the
  // current windows from the next 7 days of slots for this mentor.
  useEffect(() => {
    let cancelled = false;
    api
      .mentorAvailability(username, 7)
      .then((slots) => {
        if (cancelled) return;
        const next: DayDraft[] = WEEKDAYS.map(() => ({
          enabled: false,
          startHour: 18,
          endHour: 21,
        }));
        for (const slot of slots) {
          const parts = new Intl.DateTimeFormat("en-GB", {
            timeZone: DHAKA,
            weekday: "short",
            hour: "numeric",
            hour12: false,
          }).formatToParts(new Date(slot.start));
          const weekdayName = parts.find((p) => p.type === "weekday")?.value || "";
          const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekdayName);
          const hour = Number(parts.find((p) => p.type === "hour")?.value ?? NaN) % 24;
          if (weekday < 0 || Number.isNaN(hour)) continue;
          const day = next[weekday];
          if (!day.enabled) {
            day.enabled = true;
            day.startHour = hour;
            day.endHour = hour + 1;
          } else {
            day.startHour = Math.min(day.startHour, hour);
            day.endHour = Math.max(day.endHour, hour + 1);
          }
        }
        setDays(next);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [username]);

  async function save() {
    if (busy) return;
    const availability: AvailabilityWindow[] = [];
    for (let weekday = 0; weekday < 7; weekday++) {
      const day = days[weekday];
      if (!day.enabled) continue;
      if (day.endHour <= day.startHour) {
        setError(`${WEEKDAYS[weekday]}: the end time must be after the start time.`);
        return;
      }
      availability.push({ weekday, startHour: day.startHour, endHour: day.endHour });
    }
    setBusy(true);
    setError("");
    setNote("");
    try {
      await api.updateMyAvailability(availability);
      setNote(
        availability.length === 0
          ? "Saved — you are not bookable right now. Turn a day on whenever you are ready."
          : "Saved — learners can now book these times (Bangladesh time).",
      );
    } catch (e) {
      setError(errorText(e, "Could not save your availability. Try again."));
    } finally {
      setBusy(false);
    }
  }

  function update(weekday: number, patch: Partial<DayDraft>) {
    setDays((prev) => prev.map((day, i) => (i === weekday ? { ...day, ...patch } : day)));
    setNote("");
  }

  return (
    <section className="mt-6 rounded-[20px] border border-gold/40 bg-card p-5" aria-label="Your mentor availability">
      <h2 className="flex items-center gap-2 text-[16px] font-extrabold">
        <Icon name="calendar" size={19} className="text-gold" /> Your availability
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        Choose the days and hours learners can book you. Times are Bangladesh time (Asia/Dhaka).
        {loaded ? "" : " Loading your current windows…"}
      </p>
      <div className="mt-4 space-y-2.5">
        {WEEKDAYS.map((label, weekday) => {
          const day = days[weekday];
          return (
            <div
              key={label}
              className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-navy/40 px-3.5 py-3"
            >
              <label className="flex min-w-32 flex-1 cursor-pointer items-center gap-2.5 text-[14px] font-extrabold">
                <input
                  type="checkbox"
                  checked={day.enabled}
                  onChange={(e) => update(weekday, { enabled: e.target.checked })}
                  className="h-5 w-5 accent-[#2dd4bf]"
                  aria-label={`Available on ${label}`}
                />
                {label}
              </label>
              <label className="flex items-center gap-1.5 text-[12.5px] font-bold text-muted">
                From
                <select
                  value={day.startHour}
                  disabled={!day.enabled}
                  onChange={(e) => update(weekday, { startHour: Number(e.target.value) })}
                  aria-label={`${label} start hour`}
                  className="min-h-10 rounded-xl border border-line-2 bg-card px-2 text-[13px] font-bold text-ink disabled:opacity-40"
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-[12.5px] font-bold text-muted">
                To
                <select
                  value={day.endHour}
                  disabled={!day.enabled}
                  onChange={(e) => update(weekday, { endHour: Number(e.target.value) })}
                  aria-label={`${label} end hour`}
                  className="min-h-10 rounded-xl border border-line-2 bg-card px-2 text-[13px] font-bold text-ink disabled:opacity-40"
                >
                  {[...HOURS, 24].map((h) => (
                    <option key={h} value={h}>
                      {h === 24 ? "12:00 AM (midnight)" : hourLabel(h)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          );
        })}
      </div>
      {error && (
        <p className="mt-3 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose" role="alert">
          {error}
        </p>
      )}
      {note && (
        <p className="mt-3 rounded-xl bg-teal/10 px-3.5 py-2.5 text-[13px] font-bold text-teal" role="status">
          {note}
        </p>
      )}
      <button type="button" onClick={save} disabled={busy} className={`${primaryBtn} mt-4`}>
        <Icon name="check" size={16} /> {busy ? "Saving…" : "Save availability"}
      </button>
    </section>
  );
}
