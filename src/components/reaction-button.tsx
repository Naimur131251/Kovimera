"use client";

import { useState } from "react";
import { Icon, type IconName } from "./icons";

/**
 * Facebook-style reaction button: spring pop + floating particle burst on
 * react, calm settle on un-react, animated count. Transform/opacity only,
 * particles are absolutely positioned so nothing shifts layout.
 * prefers-reduced-motion disables the burst and pop (see globals.css).
 */

const PARTICLES = [
  { x: -36, y: -46, rotate: -24, size: 13, delay: 0 },
  { x: -22, y: -60, rotate: -10, size: 16, delay: 30 },
  { x: -8, y: -52, rotate: 6, size: 11, delay: 60 },
  { x: 4, y: -66, rotate: 14, size: 15, delay: 15 },
  { x: 16, y: -54, rotate: 22, size: 12, delay: 45 },
  { x: 30, y: -62, rotate: 30, size: 16, delay: 75 },
  { x: 40, y: -40, rotate: 38, size: 11, delay: 90 },
  { x: -44, y: -30, rotate: -36, size: 10, delay: 105 },
];

export function ReactionButton({
  icon,
  label,
  count,
  active,
  activeClass,
  onClick,
  variant = "pill",
  ariaLabel,
}: {
  icon: IconName;
  /** Visible text label (pill variant). */
  label?: string;
  count: number;
  active: boolean;
  /** Text/background classes for the active (filled) state. */
  activeClass: string;
  onClick: () => void;
  variant?: "pill" | "rail";
  ariaLabel?: string;
}) {
  const [burstKey, setBurstKey] = useState(0);
  const [anim, setAnim] = useState<"none" | "pop" | "calm">("none");

  function handleClick() {
    if (!active) {
      setBurstKey((k) => k + 1);
      setAnim("pop");
    } else {
      setAnim("calm");
    }
    onClick();
  }

  const particles = anim === "pop" && (
    <span key={burstKey} className="pointer-events-none absolute inset-0" aria-hidden="true">
      {PARTICLES.map((particle, i) => (
        <span
          key={i}
          className="reaction-particle absolute left-1/2 top-1/2"
          style={
            {
              "--rx": `${particle.x}px`,
              "--ry": `${particle.y}px`,
              "--rr": `${particle.rotate}deg`,
              animationDelay: `${particle.delay}ms`,
            } as React.CSSProperties
          }
        >
          <Icon name={icon} size={particle.size} filled />
        </span>
      ))}
    </span>
  );

  const animatedIcon = (size: number) => (
    <span
      key={`${anim}-${burstKey}`}
      className={`relative inline-grid place-items-center ${
        anim === "pop" ? "reaction-pop" : anim === "calm" ? "reaction-calm" : ""
      }`}
    >
      <Icon name={icon} size={size} filled={active} />
      {particles}
    </span>
  );

  const animatedCount = (
    <span key={burstKey + (anim === "calm" ? 10000 : 0)} className={anim === "none" ? "" : "count-pop inline-block"}>
      {count.toLocaleString()}
    </span>
  );

  if (variant === "rail") {
    return (
      <span className="flex flex-col items-center gap-1">
        <button
          type="button"
          onClick={handleClick}
          aria-label={ariaLabel || label}
          aria-pressed={active}
          className={`relative grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-[#040b16]/55 backdrop-blur transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-90 ${
            active ? activeClass : "text-white"
          }`}
        >
          {animatedIcon(26)}
        </button>
        <span className="text-[12px] font-extrabold text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
          {animatedCount}
        </span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      className={`relative inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-95 ${
        active ? activeClass : "text-muted hover:text-ink"
      }`}
    >
      {animatedIcon(18)}
      {label} · {animatedCount}
    </button>
  );
}
