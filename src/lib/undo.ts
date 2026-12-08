import { UNDO, UNDO_TEXT } from '@config/ui_config';
import { toast, useToastStore } from '@/stores/toastStore';

export interface UndoableChange {
  /** Toast title, e.g. "Asset deleted". */
  title: string;
  body?: string;
  /** Puts back what the change took away (it has already disappeared from view). */
  undo: () => void;
  /**
   * Makes the change permanent (deletes on the server, removes files). Runs once the Undo window
   * closes. If it fails, `undo` runs and the user is told why.
   */
  commit?: () => Promise<void> | void;
}

// Changes waiting for their Undo window to close, by toast id. Finished early if the page closes.
const waiting = new Map<number, () => Promise<void>>();

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    for (const finish of [...waiting.values()]) void finish();
  });
}

/**
 * Shows a toast with an Undo button for a change that has already been applied on screen. The
 * change is committed when the toast closes; Undo cancels it instead. Returns the toast id.
 */
export function withUndo({ title, body, undo, commit }: UndoableChange): number {
  let settled = false;
  let committing: Promise<void> | null = null;
  let id = 0;

  const finish = () => {
    if (committing) return committing;
    if (settled) return Promise.resolve();
    settled = true;
    waiting.delete(id);
    committing = (async () => {
      try {
        await commit?.();
      } catch (error) {
        undo();
        toast({
          title: UNDO_TEXT.commitFailed,
          body: UNDO_TEXT.commitFailedBody((error as Error).message),
          tone: 'danger',
        });
      }
    })();
    return committing;
  };

  id = toast({
    title,
    body,
    durationMs: UNDO.windowMs,
    action: {
      label: UNDO_TEXT.undo,
      onSelect: () => {
        if (settled) return;
        settled = true;
        waiting.delete(id);
        undo();
        toast({ title: UNDO_TEXT.restored, body });
      },
    },
    onClose: () => void finish(),
  });
  waiting.set(id, finish);
  return id;
}

/** Commits every change still waiting for its Undo window (tests, and before actions that depend on them). */
export async function commitPendingChanges(): Promise<void> {
  const entries = [...waiting.entries()];
  // Closing each toast starts its commit; calling finish again returns that same commit.
  entries.forEach(([id]) => useToastStore.getState().dismiss(id));
  await Promise.all(entries.map(([, finish]) => finish()));
}
