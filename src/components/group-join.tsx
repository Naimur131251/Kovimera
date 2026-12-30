"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Group } from "@/lib/types";

export function JoinGroupButton({
  group,
  onChange,
}: {
  group: Group;
  onChange: (joined: boolean, memberCount?: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError("");
    const next = !group.joined;
    onChange(next, group.memberCount + (next ? 1 : -1));
    try {
      const res = await api.joinGroup(group.slug);
      onChange(res.joined, res.memberCount);
    } catch (e) {
      onChange(!next, group.memberCount);
      setError(e instanceof ApiError ? e.message : "Could not update membership.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="inline-flex flex-col items-end">
      <button
        onClick={toggle}
        disabled={busy}
        aria-pressed={group.joined}
        className={
          group.joined
            ? "min-h-10 rounded-full border border-line-2 px-4 py-2 text-[13px] font-extrabold text-muted transition active:scale-95 disabled:opacity-60"
            : "min-h-10 rounded-full bg-gradient-to-br from-teal to-teal-dark px-4 py-2 text-[13px] font-extrabold text-[#03211c] transition active:scale-95 disabled:opacity-60"
        }
      >
        {busy ? "…" : group.joined ? "Joined ✓" : "Join"}
      </button>
      {error && <span className="mt-1 max-w-[170px] text-right text-[11px] font-semibold text-rose">{error}</span>}
    </span>
  );
}

