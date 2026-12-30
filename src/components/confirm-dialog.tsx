"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./icons";

/**
 * Accessible confirmation dialog for destructive actions.
 * - role="alertdialog", aria-modal, labelled + described by its text
 * - Esc and backdrop click cancel; Tab stays inside the dialog
 * - Focus starts on Cancel (safe default) and returns to the opener
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  busy = false,
  error = "",
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const bodyId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [onCancel]);

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="sheet-up w-full max-w-md rounded-t-[24px] border border-line bg-card p-6 sm:rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="grid h-12 w-12 place-items-center rounded-full bg-rose/15 text-rose">
          <Icon name="trash" size={22} />
        </span>
        <h2 id={titleId} className="mt-4 text-[19px] font-extrabold leading-snug">
          {title}
        </h2>
        <p id={bodyId} className="mt-1.5 text-[14px] leading-relaxed text-muted">
          {body}
        </p>
        {error && (
          <p
            className="mt-3 rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="mt-5 flex gap-2.5">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line-2 bg-card px-4 py-2.5 text-sm font-extrabold text-muted transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal active:scale-95 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-rose px-4 py-2.5 text-sm font-extrabold text-[#3b0712] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose active:scale-95 disabled:opacity-50"
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
