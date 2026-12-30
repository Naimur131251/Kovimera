"use client";

import type { LiveSession, LiveStatus } from "@/lib/phase3";
import { Chip } from "./ui";

export function StatusBadge({ status }: { status: LiveStatus }) {
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white">
        <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" /> Live now
      </span>
    );
  }
  if (status === "ended") return <Chip tone="grey">Ended</Chip>;
  return <Chip tone="gold">Upcoming</Chip>;
}

export function sessionTimeLabel(session: LiveSession): string {
  if (!session.startsAt) return session.status === "live" ? "Happening now" : "";
  const date = new Date(session.startsAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
