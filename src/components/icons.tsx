/** Inline SVG icons (stroke style, matching the approved prototype). */
const paths: Record<string, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  map: (
    <>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9.2" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c1.6-3.4 4.3-5 7.5-5s5.9 1.6 7.5 5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20.5 20.5-4.6-4.6" />
    </>
  ),
  bell: (
    <>
      <path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9" />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  bookmark: <path d="M6 3.5h12V21l-6-4.2L6 21z" />,
  message: <path d="M21 12a8 8 0 0 1-8 8H4l2.2-3.1A8 8 0 1 1 21 12z" />,
  share: (
    <>
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="17.5" cy="5.5" r="2.6" />
      <circle cx="17.5" cy="18.5" r="2.6" />
      <path d="m8.4 10.8 6.8-4M8.4 13.2l6.8 4" />
    </>
  ),
  bulb: (
    <>
      <path d="M9.5 18h5M10.5 21h3" />
      <path d="M12 3a6 6 0 0 1 3.6 10.8c-.7.6-1.1 1.2-1.1 2.2h-5c0-1-.4-1.6-1.1-2.2A6 6 0 0 1 12 3z" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" />
      <path d="M19 16.5l.8 2.2 2.2.8-2.2.8L19 22.5l-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  check: <path d="m4.5 12.5 5 5 10-11" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  flame: (
    <path d="M12 3c.8 3.2-.6 4.9-2 6.4C8.7 10.8 7.5 12 7.5 14a4.6 4.6 0 0 0 9.2 0c0-1.5-.7-2.6-1.5-3.8-.3 1-.9 1.7-1.8 2.1.4-3-.3-6.4-1.4-9.3z" />
  ),
  zap: <path d="M13 2.5 4.5 13.5H11L9.8 21.5 18.5 10H12z" />,
  play: <path d="M7 4.8v14.4L19 12z" />,
  code: <path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5" />,
  external: (
    <>
      <path d="M14 4h6v6M20 4l-9 9" />
      <path d="M19 13.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  back: <path d="m14.5 5-7 7 7 7" />,
  shield: (
    <>
      <path d="M12 3 5 5.8v5.4c0 4.6 3 7.9 7 9.8 4-1.9 7-5.2 7-9.8V5.8z" />
      <path d="m9 11.8 2.2 2.2 4-4.2" />
    </>
  ),
  trophy: (
    <>
      <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z" />
      <path d="M7.5 5.5H4.8a2.8 2.8 0 0 0 2.9 4.4M16.5 5.5h2.7a2.8 2.8 0 0 1-2.9 4.4M12 14v3.5M8.5 20.5h7M10 17.5h4l.6 3H9.4z" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-5.4-6.5-10.4A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.6C18.5 15.6 12 21 12 21z" />
      <circle cx="12" cy="10.5" r="2.3" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11.5" height="11.5" rx="2.5" />
      <path d="M5.5 15h-1A1 1 0 0 1 3.5 14V5a1.5 1.5 0 0 1 1.5-1.5h9A1 1 0 0 1 15 4.5v1" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.4" />
    </>
  ),
  rocket: (
    <>
      <path d="M12 15c5-3.5 6.8-8.6 6.8-12.5C15 2.6 9.8 4.4 6.3 9.4L4 15.5l5.6-2.2" />
      <path d="M6.3 9.4 3 8.8l1.8 4.5M9.8 13l1.7 4.8 1-3.3" />
      <circle cx="14" cy="8" r="1.8" />
    </>
  ),
  book: (
    <>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7z" />
      <path d="M5 18.5V4.5M19 18v3H6.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.6" />
      <path d="M2.8 20c1.2-3 3.5-4.4 6.2-4.4s5 1.4 6.2 4.4" />
      <path d="M15.8 5.4a3.6 3.6 0 0 1 0 6.2M18 15.9c1.5.6 2.6 1.9 3.2 4.1" />
    </>
  ),
  arrowRight: <path d="M4 12h15M14 6l6 6-6 6" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.06-.4.1-.8.1-1.2z" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3" />
      <path d="m16 17 5-5-5-5M21 12H9" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  send: (
    <>
      <path d="m21 3-9.5 9.5M21 3l-6.8 18-2.7-8.5L3 9.8z" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9.5 7V4.5A1.5 1.5 0 0 1 11 3h2a1.5 1.5 0 0 1 1.5 1.5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.3-5.6M20 3.5V8h-4.5" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  scale: (
    <>
      <path d="M12 4v16M8 20h8M12 6H5m7 0h7" />
      <path d="M5 6 2.8 12a3.4 3.4 0 0 0 4.4 0zM19 6l-2.2 6a3.4 3.4 0 0 0 4.4 0z" />
    </>
  ),
  graduation: (
    <>
      <path d="m12 4 10 4.5L12 13 2 8.5z" />
      <path d="M6.5 10.8V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-5.2M22 8.5V15" />
    </>
  ),
  dots: (
    <>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  notebook: (
    <>
      <path d="M6 3.5h13v17H6z" />
      <path d="M6 3.5A1.5 1.5 0 0 0 4.5 5v14A1.5 1.5 0 0 0 6 20.5M9.5 8h6M9.5 12h6" />
    </>
  ),
  heart: (
    <path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8 3.2c0 5.7-8 10.7-8 10.7z" />
  ),
  video: (
    <>
      <rect x="3" y="6.5" width="12.5" height="11" rx="3" />
      <path d="m15.5 10.5 5.5-3v9l-5.5-3" />
    </>
  ),
  radio: (
    <>
      <circle cx="12" cy="12" r="2.2" />
      <path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" />
    </>
  ),
  bot: (
    <>
      <rect x="4.5" y="8.5" width="15" height="11" rx="3.5" />
      <path d="M12 8.5V4.8M9 4.8h6" />
      <circle cx="9.2" cy="13.5" r="0.6" fill="currentColor" />
      <circle cx="14.8" cy="13.5" r="0.6" fill="currentColor" />
      <path d="M9.5 16.8h5" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="3" />
      <path d="M9 7.5V6a3 3 0 0 1 3-3 3 3 0 0 1 3 3v1.5M3 12.5h18M12 11v3" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="m9.3 13.8-1.8 7 4.5-2.6 4.5 2.6-1.8-7" />
      <path d="m9.8 9 1.7 1.7 3-3.2" />
    </>
  ),
};

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 22,
  className = "",
  filled = false,
}: {
  name: IconName;
  size?: number;
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export function VerifiedBadge({ size = 16 }: { size?: number }) {
  return (
    <span
      className="ml-1 inline-grid shrink-0 place-items-center rounded-full bg-teal align-[-3px] text-[#04231e]"
      style={{ width: size, height: size }}
      title="Verified by Kovimera"
      aria-label="Verified"
    >
      <Icon name="check" size={Math.round(size * 0.62)} className="[stroke-width:3.4]" />
    </span>
  );
}
