"use client";

import { useEffect, useState } from "react";
import { syncQueue } from "@/lib/pwa";
import { Icon } from "./icons";
import { Logo } from "./ui";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "kovimera_install_dismissed_at";
const DISMISS_DAYS = 14;

/**
 * Phase 4 PWA shell behaviour:
 *  - registers /sw.js (production only, so dev never serves stale code)
 *  - install prompt (Android/Chrome) + iOS Add-to-Home-Screen hint,
 *    dismissible for 14 days, hidden when already installed
 *  - "new version" update prompt instead of trapping users on a stale build
 *  - syncs the offline lesson-completion queue when connectivity returns
 */
export function PwaManager() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [updateReady, setUpdateReady] = useState<ServiceWorker | null>(null);
  const [synced, setSynced] = useState(0);

  useEffect(() => {
    const trySync = () => {
      syncQueue()
        .then((n) => {
          if (n > 0) setSynced(n);
        })
        .catch(() => undefined);
    };
    trySync();
    window.addEventListener("online", trySync);

    const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
    const recentlyDismissed = Date.now() - dismissedAt < DISMISS_DAYS * 86400e3;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      if (!standalone && !recentlyDismissed) {
        setInstallEvent(e as BeforeInstallPromptEvent);
      }
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIos && !standalone && !recentlyDismissed) {
      window.setTimeout(() => setShowIosHint(true), 1200);
    }

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (reg.waiting && navigator.serviceWorker.controller) {
            setUpdateReady(reg.waiting);
          }
          reg.addEventListener("updatefound", () => {
            const worker = reg.installing;
            if (!worker) return;
            worker.addEventListener("statechange", () => {
              if (worker.state === "installed" && navigator.serviceWorker.controller) {
                setUpdateReady(worker);
              }
            });
          });
        })
        .catch(() => undefined);
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading) return;
        reloading = true;
        window.location.reload();
      });
    }

    return () => {
      window.removeEventListener("online", trySync);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  useEffect(() => {
    if (!synced) return;
    const t = window.setTimeout(() => setSynced(0), 5000);
    return () => window.clearTimeout(t);
  }, [synced]);

  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setInstallEvent(null);
    setShowIosHint(false);
  };

  return (
    <>
      {synced > 0 && (
        <div className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl border border-teal/40 bg-navy-2 px-4 py-3 text-center text-sm font-bold shadow-2xl lg:bottom-6">
          Back online — {synced} offline lesson{synced === 1 ? "" : "s"} synced. XP added.
        </div>
      )}

      {updateReady && (
        <div className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line-2 bg-navy-2 px-4 py-3 shadow-2xl lg:bottom-6">
          <p className="flex-1 text-sm font-bold">A new version of Kovimera is ready.</p>
          <button
            type="button"
            onClick={() => updateReady.postMessage({ type: "SKIP_WAITING" })}
            className="shrink-0 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-4 py-2 text-sm font-extrabold text-[#03211c]"
          >
            Update
          </button>
          <button
            type="button"
            aria-label="Dismiss update"
            onClick={() => setUpdateReady(null)}
            className="shrink-0 text-muted hover:text-ink"
          >
            <Icon name="x" size={18} />
          </button>
        </div>
      )}

      {(installEvent || showIosHint) && !updateReady && (
        <div className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line-2 bg-navy-2 px-4 py-3 shadow-2xl lg:bottom-6">
          <Logo size={40} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold">Install Kovimera</p>
            <p className="text-[12.5px] leading-snug text-muted">
              {installEvent
                ? "Faster opens, offline lessons, streak reminders."
                : "Tap Share, then “Add to Home Screen” for the app experience."}
            </p>
          </div>
          {installEvent && (
            <button
              type="button"
              onClick={async () => {
                await installEvent.prompt();
                await installEvent.userChoice.catch(() => undefined);
                dismiss();
              }}
              className="shrink-0 rounded-xl bg-gradient-to-br from-teal to-teal-dark px-4 py-2 text-sm font-extrabold text-[#03211c]"
            >
              Install
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss install prompt"
            onClick={dismiss}
            className="shrink-0 text-muted hover:text-ink"
          >
            <Icon name="x" size={18} />
          </button>
        </div>
      )}
    </>
  );
}
