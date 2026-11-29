import { create } from 'zustand';
import { TOAST } from '@config/ui_config';

export type ToastTone = 'neutral' | 'success' | 'danger';

export interface Toast {
  id: number;
  title: string;
  body?: string;
  tone: ToastTone;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, 'id' | 'tone'> & { tone?: ToastTone }) => number;
  dismiss: (id: number) => void;
}

let nextId = 1;

/** Notification queue rendered by src/components/ui/Toast.tsx (ToastViewport). */
export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  push: ({ tone = 'neutral', ...toast }) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts, { id, tone, ...toast }].slice(-TOAST.maxVisible) }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Convenience for components: `toast({ title, body })`. */
export const toast = (t: Parameters<ToastState['push']>[0]) => useToastStore.getState().push(t);
