"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { config } from "@/lib/config";

const SESSION_KEY = "kovimera_splash_seen";

/**
 * Animated Steps K splash, once per session.
 * Geometry matches the final logo pack (steps clear of the K leg).
 * Click/tap to skip; prefers-reduced-motion shows the final mark instantly.
 */
const emptySubscribe = () => () => undefined;

/* Decide once per page load whether the splash shows this session. */
let splashDecision: boolean | undefined;
function shouldShowSplash(): boolean {
  if (splashDecision === undefined) {
    try {
      splashDecision = window.sessionStorage.getItem(SESSION_KEY) !== "1";
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      splashDecision = true;
    }
  }
  return splashDecision;
}

export function Splash() {
  const showThisSession = useSyncExternalStore(emptySubscribe, shouldShowSplash, () => false);
  const [dismissed, setDismissed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const visible = showThisSession && !dismissed;

  useEffect(() => {
    if (!visible) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hold = reduced ? 700 : 1500;
    const leaveTimer = window.setTimeout(() => setLeaving(true), hold);
    const doneTimer = window.setTimeout(() => setDismissed(true), hold + 350);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <button
      type="button"
      aria-label={`${config.name} — tap to continue`}
      onClick={() => setDismissed(true)}
      className={`fixed inset-0 z-[100] grid place-items-center bg-navy transition-opacity duration-300 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{
        background:
          "radial-gradient(560px 380px at 50% 38%, rgba(45,212,191,0.16), transparent 65%), radial-gradient(480px 340px at 82% 90%, rgba(251,191,36,0.08), transparent 60%), #081426",
      }}
    >
      <span className="flex flex-col items-center px-6 text-center">
        <svg viewBox="0 0 200 200" className="h-36 w-36 sm:h-44 sm:w-44" role="img" aria-label={`${config.name} logo`}>
          <defs>
            <linearGradient id="splashTile" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0B1F3A" />
              <stop offset="1" stopColor="#155E8A" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" rx="44" fill="url(#splashTile)" stroke="rgba(148,190,233,0.4)" />
          {/* K stem + leg */}
          <rect className="splash-el" style={{ animationDelay: "0.05s" }} x="42" y="46" width="25" height="120" rx="12" fill="#FFFFFF" />
          <path
            className="splash-el"
            style={{ animationDelay: "0.15s" }}
            d="M80 118 L138 164"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="25"
            strokeLinecap="round"
          />
          {/* Teal steps pop in one by one, ascending, clear of the leg */}
          <rect className="splash-el" style={{ animationDelay: "0.38s" }} x="90" y="82" width="27" height="21" rx="6" fill="#2DD4BF" />
          <rect className="splash-el" style={{ animationDelay: "0.58s" }} x="114" y="59" width="27" height="21" rx="6" fill="#2DD4BF" />
          <rect className="splash-el" style={{ animationDelay: "0.78s" }} x="138" y="36" width="27" height="21" rx="6" fill="#2DD4BF" />
          {/* Gold goal dot */}
          <circle className="splash-dot" style={{ animationDelay: "0.98s, 1.35s" }} cx="174" cy="24" r="11" fill="#FBBF24" />
        </svg>
        <span className="splash-word mt-6 block text-4xl font-extrabold tracking-tight" style={{ animationDelay: "0.95s" }}>
          {config.name}
        </span>
        <span
          className="splash-word mt-2 block text-[11px] font-extrabold tracking-[0.34em] text-teal"
          style={{ animationDelay: "1.08s" }}
        >
          {config.tagline}
        </span>
      </span>
    </button>
  );
}
