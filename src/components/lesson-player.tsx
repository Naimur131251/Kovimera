"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  tech,
  type TopicCaptions,
  type TopicVideos,
  type VideoLanguage,
  type VideoPreferences,
  type VideoVariant,
  type VideoVariantKey,
  type VideoVoice,
} from "@/lib/tech";
import { proxiedVideoUrl } from "@/lib/video-proxy";

/**
 * Lesson video player: language (English/Bangla) x voice (Man/Woman)
 * variants with a YouTube-style CC toggle and a caption overlay synced to
 * playback. Works with YouTube embeds (unlisted uploads) and direct
 * .mp4/.webm URLs. Default: Bangla + Woman + CC on. The choice is kept in
 * localStorage and on the learner profile. Missing variants fall back to
 * the closest available one, with a note — toggles for a language/voice
 * that has no video at all are disabled.
 */

const PREFS_KEY = "kovimera_video_prefs";
const DEFAULT_PREFS: VideoPreferences = { language: "bn", voice: "woman", cc: true };

const keyOf = (language: VideoLanguage, voice: VideoVoice): VideoVariantKey =>
  `${language}${voice === "man" ? "Man" : "Woman"}` as VideoVariantKey;
const LANG_LABEL: Record<VideoLanguage, string> = { en: "English", bn: "Bangla" };
const VOICE_LABEL: Record<VideoVoice, string> = { man: "Man", woman: "Woman" };

interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Parse SRT or WebVTT caption text into cues. */
export function parseCaptions(raw: string): Cue[] {
  if (!raw) return [];
  const cues: Cue[] = [];
  const blocks = raw.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const time = (value: string): number => {
    const parts = value.trim().replace(",", ".").split(":").map(Number);
    if (parts.some((n) => !Number.isFinite(n))) return NaN;
    return parts.reduce((acc, n) => acc * 60 + n, 0);
  };
  for (const block of blocks) {
    const lines = block.split("\n").filter((l) => l.trim() !== "");
    const timing = lines.find((l) => l.includes("-->"));
    if (!timing) continue;
    const [startRaw, endRaw] = timing.split("-->");
    const start = time(startRaw);
    const end = time((endRaw || "").trim().split(/\s+/)[0]);
    const text = lines
      .slice(lines.indexOf(timing) + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (Number.isFinite(start) && Number.isFinite(end) && text) {
      cues.push({ start, end, text });
    }
  }
  return cues.sort((a, b) => a.start - b.start);
}

function readLocalPrefs(): VideoPreferences | null {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VideoPreferences>;
    return {
      language: parsed.language === "en" ? "en" : "bn",
      voice: parsed.voice === "man" ? "man" : "woman",
      cc: parsed.cc !== false,
    };
  } catch {
    return null;
  }
}

export function LessonPlayer({
  title,
  videos,
  captions,
  legacyYoutubeId,
  watermarkText,
  away,
  seekTo,
  profilePrefs,
  iframeRef,
}: {
  title: string;
  videos: TopicVideos;
  captions: TopicCaptions;
  /** Legacy single videoUrl (YouTube id) for topics without variants. */
  legacyYoutubeId?: string;
  watermarkText: string;
  away: boolean;
  /** External seek request (weak-area review), seconds. */
  seekTo: number | null;
  profilePrefs?: VideoPreferences;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
}) {
  // Player mounts after topic data loads (client-side), so reading
  // localStorage in the initializer is safe here.
  const [prefs, setPrefs] = useState<VideoPreferences>(
    () => (typeof window !== "undefined" ? readLocalPrefs() : null) || profilePrefs || DEFAULT_PREFS,
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [startAt, setStartAt] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timeRef = useRef(0);
  const playingRef = useRef(false);

  const updatePrefs = useCallback((next: VideoPreferences) => {
    setPrefs(next);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      /* storage full/blocked — profile save below still runs */
    }
    tech.saveVideoPreferences(next).catch(() => undefined);
  }, []);

  const available = useCallback(
    (language: VideoLanguage, voice: VideoVoice): VideoVariant | null => {
      const variant = videos[keyOf(language, voice)];
      return variant && variant.kind ? variant : null;
    },
    [videos],
  );
  const hasLanguage = (language: VideoLanguage) =>
    Boolean(available(language, "man") || available(language, "woman"));
  const hasVoice = (voice: VideoVoice) =>
    Boolean(available("en", voice) || available("bn", voice));
  const anyVariant = hasLanguage("en") || hasLanguage("bn");

  /* Resolve what actually plays: exact choice, else same language other
     voice, else other language same voice, else anything, else legacy. */
  const otherLang: VideoLanguage = prefs.language === "bn" ? "en" : "bn";
  const otherVoice: VideoVoice = prefs.voice === "woman" ? "man" : "woman";
  const resolved: { variant: VideoVariant; language: VideoLanguage; voice: VideoVoice } | null =
    (() => {
      const tries: [VideoLanguage, VideoVoice][] = [
        [prefs.language, prefs.voice],
        [prefs.language, otherVoice],
        [otherLang, prefs.voice],
        [otherLang, otherVoice],
      ];
      for (const [language, voice] of tries) {
        const variant = available(language, voice);
        if (variant) return { variant, language, voice };
      }
      if (legacyYoutubeId) {
        return {
          variant: { url: "", youtubeId: legacyYoutubeId, kind: "youtube" },
          language: prefs.language,
          voice: prefs.voice,
        };
      }
      return null;
    })();

  const isFallback =
    resolved !== null &&
    anyVariant &&
    (resolved.language !== prefs.language || resolved.voice !== prefs.voice);

  /* Captions follow the language actually playing; fall back to the other
     language's captions only when the playing language has none. */
  const captionLang: VideoLanguage | null = resolved
    ? captions[resolved.language].trim()
      ? resolved.language
      : captions[otherLang].trim()
        ? otherLang
        : null
    : null;
  const cues = useMemo(
    () => (captionLang ? parseCaptions(captions[captionLang]) : []),
    [captionLang, captions],
  );
  const activeCue = prefs.cc
    ? cues.find((cue) => currentTime >= cue.start && currentTime < cue.end)
    : undefined;

  const switchPrefs = (next: VideoPreferences) => {
    // Keep the learner at the same moment in the new variant.
    setStartAt(Math.floor(timeRef.current));
    setAutoplay(playingRef.current || timeRef.current > 0);
    updatePrefs(next);
  };

  /* External seek (review from a timestamp): adjust state during render
     when the request changes, then move the file player in an effect. */
  const [prevSeekTo, setPrevSeekTo] = useState<number | null>(null);
  if (seekTo !== prevSeekTo) {
    setPrevSeekTo(seekTo);
    if (seekTo !== null) {
      setStartAt(seekTo);
      setAutoplay(true);
      setCurrentTime(seekTo);
    }
  }
  useEffect(() => {
    if (seekTo === null) return;
    timeRef.current = seekTo;
    if (videoRef.current) {
      videoRef.current.currentTime = seekTo;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [seekTo]);

  /* YouTube current-time feed for caption sync (IFrame API postMessage). */
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (!String(event.origin).includes("youtube")) return;
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        const info = data?.info;
        if (info && typeof info.currentTime === "number") {
          timeRef.current = info.currentTime;
          setCurrentTime(info.currentTime);
          if (typeof info.playerState === "number") {
            playingRef.current = info.playerState === 1;
          }
        }
      } catch {
        /* not a YouTube API message */
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const onIframeLoad = () => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: "kovimera-lesson" }),
        "*",
      );
    } catch {
      /* caption sync is best-effort for embeds */
    }
  };

  /* Leaving the tab pauses direct-file playback too (embed pause is
     handled by the parent through iframeRef). */
  useEffect(() => {
    if (away) videoRef.current?.pause();
  }, [away]);

  if (!resolved) return null;
  const { variant } = resolved;
  const embedSrc =
    variant.kind === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(variant.youtubeId)}?rel=0&modestbranding=1&enablejsapi=1&cc_load_policy=0${startAt > 0 ? `&start=${startAt}` : ""}${autoplay ? "&autoplay=1" : ""}`
      : "";

  const toggleBtn = (active: boolean, disabled: boolean) =>
    `min-h-10 rounded-full border px-3.5 py-1.5 text-[13px] font-extrabold transition active:scale-95 ${
      active
        ? "border-teal bg-teal text-[#03211c]"
        : disabled
          ? "cursor-not-allowed border-line bg-card text-faint opacity-50"
          : "border-line-2 bg-card text-muted hover:text-ink"
    }`;

  return (
    <div>
      {/* Language / voice / CC controls */}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="flex items-center gap-1.5" role="group" aria-label="Video language">
          <span className="text-[12px] font-extrabold uppercase tracking-wide text-faint">
            Language
          </span>
          {(["bn", "en"] as VideoLanguage[]).map((language) => (
            <button
              key={language}
              type="button"
              disabled={!anyVariant || !hasLanguage(language)}
              aria-pressed={prefs.language === language}
              title={
                anyVariant && !hasLanguage(language)
                  ? `${LANG_LABEL[language]} video not added yet`
                  : undefined
              }
              onClick={() => switchPrefs({ ...prefs, language })}
              className={toggleBtn(prefs.language === language, !anyVariant || !hasLanguage(language))}
            >
              {LANG_LABEL[language]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Video voice">
          <span className="text-[12px] font-extrabold uppercase tracking-wide text-faint">
            Voice
          </span>
          {(["woman", "man"] as VideoVoice[]).map((voice) => (
            <button
              key={voice}
              type="button"
              disabled={!anyVariant || !hasVoice(voice)}
              aria-pressed={prefs.voice === voice}
              title={
                anyVariant && !hasVoice(voice)
                  ? `${VOICE_LABEL[voice]} voice not added yet`
                  : undefined
              }
              onClick={() => switchPrefs({ ...prefs, voice })}
              className={toggleBtn(prefs.voice === voice, !anyVariant || !hasVoice(voice))}
            >
              {VOICE_LABEL[voice]}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!captionLang}
          aria-pressed={prefs.cc}
          aria-label={prefs.cc ? "Turn captions off" : "Turn captions on"}
          title={captionLang ? "Captions (CC)" : "No captions added for this topic yet"}
          onClick={() => updatePrefs({ ...prefs, cc: !prefs.cc })}
          className={`${toggleBtn(prefs.cc && Boolean(captionLang), !captionLang)} ml-auto tracking-widest`}
        >
          CC
        </button>
      </div>

      <div
        data-protected
        className="relative aspect-video w-full overflow-hidden rounded-[20px] border border-line-2 bg-black"
      >
        {variant.kind === "youtube" ? (
          <iframe
            key={embedSrc}
            ref={iframeRef}
            title={`${title} video lesson (${LANG_LABEL[resolved.language]}, ${VOICE_LABEL[resolved.voice]} voice)`}
            src={embedSrc}
            onLoad={onIframeLoad}
            className={`h-full w-full ${away ? "blur-md" : ""}`}
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <video
            key={variant.url}
            ref={videoRef}
            title={`${title} video lesson (${LANG_LABEL[resolved.language]}, ${VOICE_LABEL[resolved.voice]} voice)`}
            src={proxiedVideoUrl(variant.url)}
            controls
            controlsList="nodownload"
            disablePictureInPicture
            playsInline
            preload="metadata"
            autoPlay={autoplay}
            onLoadedMetadata={(e) => {
              if (startAt > 0) e.currentTarget.currentTime = startAt;
            }}
            onTimeUpdate={(e) => {
              timeRef.current = e.currentTarget.currentTime;
              setCurrentTime(e.currentTarget.currentTime);
            }}
            onPlay={() => {
              playingRef.current = true;
            }}
            onPause={() => {
              playingRef.current = false;
            }}
            onContextMenu={(e) => e.preventDefault()}
            className={`h-full w-full ${away ? "blur-md" : ""}`}
          />
        )}

        {/* Caption overlay (synced to playback time) */}
        {activeCue && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-14 flex justify-center px-4"
            aria-live="off"
          >
            <p className="max-w-[92%] rounded-lg bg-black/75 px-3.5 py-1.5 text-center text-[15px] font-semibold leading-snug text-white sm:text-[17px]">
              {activeCue.text}
            </p>
          </div>
        )}

        {/* Moving watermark (deterrent: screenshots stay traceable) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <span className="watermark-drift absolute left-0 top-0 whitespace-nowrap text-[13px] font-extrabold text-white/35 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
            {watermarkText}
          </span>
          <span
            className="watermark-drift absolute left-0 top-0 whitespace-nowrap text-[13px] font-extrabold text-white/25 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]"
            style={{ animationDelay: "-13s" }}
          >
            {watermarkText}
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-[12.5px] leading-relaxed text-faint" role="status">
        {!anyVariant
          ? "This topic has one video for now — language and voice choices will appear when more versions are added."
          : isFallback
            ? `${LANG_LABEL[prefs.language]} · ${VOICE_LABEL[prefs.voice]} is not added yet — showing ${LANG_LABEL[resolved.language]} · ${VOICE_LABEL[resolved.voice]} instead.`
            : `Playing ${LANG_LABEL[resolved.language]} · ${VOICE_LABEL[resolved.voice]} voice.`}
        {captionLang && captionLang !== resolved.language
          ? ` Captions are in ${LANG_LABEL[captionLang]} for now.`
          : ""}
        {!captionLang ? " Captions (CC) are not added for this topic yet." : ""}
        {" Your choice is remembered on this device and your profile."}
      </p>
    </div>
  );
}
