'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TOAST } from '@config/ui_config';
import { cn } from '@/lib/cn';
import { useToastStore, type Toast, type ToastTone } from '@/stores/toastStore';

const TONE_BAR: Record<ToastTone, string> = {
  neutral: 'bg-accent',
  success: 'bg-signal',
  danger: 'bg-danger',
};

/**
 * Counts down while `running`, keeping the time already spent when paused. Calls `onDone` once
 * the full duration has run.
 */
function useCountdown(durationMs: number, running: boolean, onDone: () => void) {
  const left = useRef(durationMs);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const timer = setTimeout(() => done.current(), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [running]);
}

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const act = useToastStore((s) => s.act);
  // Keyboard focus pauses the timer. So does the pointer, on toasts with an action (Undo), so it
  // can't vanish while being reached for; plain notices still leave on time, uncovering whatever
  // is underneath.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = focused || (hovered && !!toast.action);
  useCountdown(toast.durationMs ?? TOAST.durationMs, !paused, () => dismiss(toast.id));

  return (
    <li
      role={toast.tone === 'danger' ? 'alert' : 'status'}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
      className="pointer-events-auto relative flex w-80 items-start gap-3 overflow-hidden rounded-panel border border-line bg-surface py-3 pr-2 pl-4 shadow-panel max-sm:w-full"
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1', TONE_BAR[toast.tone])} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-fg">{toast.title}</p>
        {toast.body && <p className="mt-0.5 text-sm break-words text-fg-muted">{toast.body}</p>}
      </div>
      {toast.action && (
        <button
          type="button"
          onClick={() => act(toast.id)}
          className="shrink-0 rounded-input px-2 py-0.5 text-sm font-medium text-accent hover:bg-accent-soft"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label={TOAST.dismiss}
        onClick={() => dismiss(toast.id)}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-input text-fg-muted hover:bg-surface-raised hover:text-fg"
      >
        <X size={14} />
      </button>
    </li>
  );
}

/**
 * Renders queued notifications in the bottom-right corner (above the bottom nav bar on phones).
 * Mounted once in the root layout.
 */
export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <section aria-label={TOAST.regionLabel}>
      <ol className="pointer-events-none fixed right-4 bottom-4 z-[60] flex flex-col gap-2 max-sm:bottom-20 max-sm:left-4">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </ol>
    </section>
  );
}
