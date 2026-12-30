import { api, getToken, readOfflineQueue, writeOfflineQueue } from "./api";

/**
 * Phase 4 PWA helpers: offline lesson-completion queue + Web Push subscribe.
 * Queue lives in localStorage; entries sync automatically when back online
 * (see components/pwa.tsx). Server completion is idempotent, so a replay
 * after a half-failed sync never double-awards XP.
 */

export async function syncQueue(): Promise<number> {
  if (typeof window === "undefined" || !navigator.onLine || !getToken()) return 0;
  const queue = readOfflineQueue();
  if (!queue.length) return 0;
  const remaining: ReturnType<typeof readOfflineQueue> = [];
  let synced = 0;
  for (const item of queue) {
    try {
      await api.completeLessonOnline(item.slug, item.answers, item.score);
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }
  writeOfflineQueue(remaining);
  return synced;
}

/* ---------- Web Push ---------- */

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(b64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export type PushState =
  | "unsupported"
  | "not-configured"
  | "denied"
  | "subscribed"
  | "unsubscribed";

export async function pushState(): Promise<PushState> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }
  const config = await api.pushConfig().catch(() => ({ enabled: false, publicKey: "" }));
  if (!config.enabled || !config.publicKey) return "not-configured";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  return sub ? "subscribed" : "unsubscribed";
}

export async function subscribePush(): Promise<PushState> {
  const config = await api.pushConfig();
  if (!config.enabled || !config.publicKey) return "not-configured";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "unsubscribed";
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey) as BufferSource,
    }));
  await api.pushSubscribe(sub.toJSON());
  return "subscribed";
}

export async function unsubscribePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await api.pushUnsubscribe(sub.endpoint).catch(() => undefined);
    await sub.unsubscribe().catch(() => undefined);
  }
  return "unsubscribed";
}
