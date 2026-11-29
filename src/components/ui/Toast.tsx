'use client';

import { X } from 'lucide-react';
import { useEffect } from 'react';
import { TOAST } from '@config/ui_config';
import { cn } from '@/lib/cn';
import { useToastStore, type Toast, type ToastTone } from '@/stores/toastStore';

const TONE_BAR: Record<ToastTone, string> = {
  neutral: 'bg-accent',
  success: 'bg-signal',
  danger: 'bg-danger',
};

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);

  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), TOAST.durationMs);
    return () => clearTimeout(timer);
  }, [toast.id, dismiss]);

  return (
    <li
      role={toast.tone === 'danger' ? 'alert' : 'status'}
      className="pointer-events-auto relative flex w-80 items-start gap-3 overflow-hidden rounded-panel border border-line bg-surface py-3 pr-2 pl-4 shadow-panel"
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1', TONE_BAR[toast.tone])} />
      <div className="flex-1">
        <p className="text-sm font-medium text-fg">{toast.title}</p>
        {toast.body && <p className="mt-0.5 text-sm text-fg-muted">{toast.body}</p>}
      </div>
      <button
        type="button"
        aria-label={TOAST.dismiss}
        onClick={() => dismiss(toast.id)}
        className="inline-flex size-6 items-center justify-center rounded-input text-fg-muted hover:bg-surface-raised hover:text-fg"
      >
        <X size={14} />
      </button>
    </li>
  );
}

/** Renders queued notifications in the bottom-right corner. Mounted once in the root layout. */
export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <section aria-label={TOAST.regionLabel}>
      <ol className="pointer-events-none fixed right-4 bottom-4 z-[60] flex flex-col gap-2">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </ol>
    </section>
  );
}
