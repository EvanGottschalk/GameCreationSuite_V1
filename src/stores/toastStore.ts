import { create } from 'zustand';
import { TOAST } from '@config/ui_config';

export type ToastTone = 'neutral' | 'success' | 'danger';

export interface Toast {
  id: number;
  title: string;
  body?: string;
  tone: ToastTone;
  /** One button on the toast (e.g. Undo). Choosing it closes the toast without `onClose`. */
  action?: { label: string; onSelect: () => void };
  /** Overrides the auto-dismiss delay. */
  durationMs?: number;
  /** Called when the toast closes any way except through its action. */
  onClose?: () => void;
}

type NewToast = Omit<Toast, 'id' | 'tone'> & { tone?: ToastTone };

interface ToastState {
  toasts: Toast[];
  push: (toast: NewToast) => number;
  /** Closes a toast (timer, Dismiss button, or code). Runs its `onClose`. */
  dismiss: (id: number) => void;
  /** Runs a toast's action and closes it. */
  act: (id: number) => void;
}

let nextId = 1;

/** Notification queue rendered by src/components/ui/Toast.tsx (ToastViewport). */
export const useToastStore = create<ToastState>()((set, get) => ({
  toasts: [],
  push: ({ tone = 'neutral', ...toast }) => {
    const id = nextId++;
    const all = [...get().toasts, { id, tone, ...toast }];
    const dropped = all.slice(0, Math.max(0, all.length - TOAST.maxVisible));
    set({ toasts: all.slice(-TOAST.maxVisible) });
    // Toasts pushed out by newer ones close normally (an Undo toast then finishes its delete).
    dropped.forEach((t) => t.onClose?.());
    return id;
  },
  dismiss: (id) => {
    const toast = get().toasts.find((t) => t.id === id);
    if (!toast) return;
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    toast.onClose?.();
  },
  act: (id) => {
    const toast = get().toasts.find((t) => t.id === id);
    if (!toast) return;
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    toast.action?.onSelect();
  },
}));

/** Convenience for components: `toast({ title, body })`. */
export const toast = (t: NewToast) => useToastStore.getState().push(t);
