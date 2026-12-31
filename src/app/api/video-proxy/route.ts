import { isHuggingFaceVideoUrl } from "@/lib/video-proxy";

/**
 * Same-origin streaming proxy for Hugging Face lesson videos only.
 * Chrome blocks HF resolve URLs embedded cross-origin (Xet CDN 403 on
 * embedded range requests), so the lesson player loads them from here.
 * Range requests are forwarded so seeking works. Anything that is not
 * an https huggingface.co dataset resolve .mp4/.webm/.m4v URL is
 * rejected — this must never become an open proxy.
 */

export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
};

async function proxy(request: Request, method: "GET" | "HEAD"): Promise<Response> {
  const target = new URL(request.url).searchParams.get("url") || "";
  if (!isHuggingFaceVideoUrl(target)) {
    return new Response("Only Hugging Face dataset video URLs can be proxied.", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const upstreamHeaders = new Headers();
  const range = request.headers.get("range");
  if (range) upstreamHeaders.set("range", range);
  const ifRange = request.headers.get("if-range");
  if (ifRange) upstreamHeaders.set("if-range", ifRange);

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method,
      headers: upstreamHeaders,
      redirect: "follow",
    });
  } catch {
    return new Response("The video host could not be reached.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  if (!upstream.ok && upstream.status !== 206) {
    return new Response("The video could not be loaded from its host.", {
      status: upstream.status === 404 ? 404 : 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const headers = new Headers();
  const ext = target.split("?")[0].split(".").pop()?.toLowerCase() || "";
  const upstreamType = upstream.headers.get("content-type") || "";
  headers.set(
    "content-type",
    upstreamType.startsWith("video/") ? upstreamType : CONTENT_TYPES[ext] || "video/mp4",
  );
  for (const name of ["content-length", "content-range", "etag", "last-modified"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("accept-ranges", upstream.headers.get("accept-ranges") || "bytes");
  headers.set("cache-control", "public, max-age=86400, immutable");
  headers.set("content-disposition", "inline");

  return new Response(method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}

export function GET(request: Request): Promise<Response> {
  return proxy(request, "GET");
}

export function HEAD(request: Request): Promise<Response> {
  return proxy(request, "HEAD");
}
