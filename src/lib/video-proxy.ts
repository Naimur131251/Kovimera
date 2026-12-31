/**
 * Hugging Face lesson videos are served through a same-origin proxy.
 * Direct navigation to a Hugging Face resolve URL plays, but Chrome
 * refuses the same file when embedded cross-origin (the Xet CDN answers
 * embedded range requests with 403), so the player rewrites only those
 * URLs to /api/video-proxy. YouTube and other direct URLs are untouched.
 */

const HF_RESOLVE_PATH =
  /^\/datasets\/[^/]+\/[^/]+\/resolve\/[^/]+\/.+\.(mp4|webm|m4v)$/i;

/** True only for https Hugging Face dataset resolve video URLs. */
export function isHuggingFaceVideoUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return (
      url.protocol === "https:" &&
      url.hostname === "huggingface.co" &&
      !url.username &&
      !url.password &&
      HF_RESOLVE_PATH.test(url.pathname)
    );
  } catch {
    return false;
  }
}

/** Same-origin proxy URL for HF videos; every other URL unchanged. */
export function proxiedVideoUrl(raw: string): string {
  if (!isHuggingFaceVideoUrl(raw)) return raw;
  return `/api/video-proxy?url=${encodeURIComponent(raw)}`;
}
