import { createJSONStorage, type StateStorage } from 'zustand/middleware';
import {
  DOCUMENT_SAVE_DEBOUNCE_MS,
  DOCUMENT_SAVE_RETRY_MS,
  SAVED_STATE_TOAST_TEXT,
  stateRoute,
} from '@config/data_config';
import { toast } from '@/stores/toastStore';
import { ApiError, apiJson } from './apiClient';
import { ensureLocalImport } from './localImport';

/**
 * A zustand `persist` storage backed by the database (/api/state/<name>), so a store's saved state
 * is the same in every browser. Writes are debounced and sent again when the page is hidden.
 *
 * A store's writes are ignored until its saved state has been read: a change made while the read
 * is in flight (or after it failed) must never overwrite what's in the database with defaults.
 */
export function createServerStateStorage(
  debounceMs = DOCUMENT_SAVE_DEBOUNCE_MS,
  retryMs = DOCUMENT_SAVE_RETRY_MS,
): StateStorage & { flush(): Promise<void> } {
  const loaded = new Set<string>();
  const lastSaved = new Map<string, string>();
  const pending = new Map<string, string>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  // Documents whose last save failed. The user hears about it once, and again when it recovers.
  const failing = new Set<string>();
  let loadFailureShown = false;

  function schedule(name: string, delay: number) {
    clearTimeout(timers.get(name));
    timers.set(
      name,
      setTimeout(() => void send(name), delay),
    );
  }

  async function send(name: string, keepalive = false): Promise<void> {
    clearTimeout(timers.get(name));
    timers.delete(name);
    const value = pending.get(name);
    if (value === undefined) return;
    pending.delete(name);
    if (value === lastSaved.get(name)) return;
    lastSaved.set(name, value);
    try {
      await apiJson<void>(stateRoute(name), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        // The value is already JSON; wrap it without parsing it again.
        body: `{"data":${value}}`,
        keepalive,
      });
      if (failing.delete(name) && failing.size === 0) {
        toast({ title: SAVED_STATE_TOAST_TEXT.saved, tone: 'success' });
      }
    } catch (error) {
      // Not saved: forget it was, so the next change sends the whole state again.
      lastSaved.delete(name);
      // The server refused this value (e.g. too large): sending it again won't help.
      const refused = error instanceof ApiError && error.status >= 400 && error.status < 500;
      if (refused) {
        toast({ title: SAVED_STATE_TOAST_TEXT.saveFailed, body: error.message, tone: 'danger' });
        return;
      }
      // Unreachable: try again later, unless a newer change is already waiting.
      if (!pending.has(name)) pending.set(name, value);
      if (!timers.has(name)) schedule(name, retryMs);
      if (failing.size === 0) {
        toast({
          title: SAVED_STATE_TOAST_TEXT.saveFailed,
          body: SAVED_STATE_TOAST_TEXT.saveFailedBody,
          tone: 'danger',
        });
      }
      failing.add(name);
    }
  }

  const flushAll = (keepalive = false) =>
    Promise.all([...pending.keys()].map((name) => send(name, keepalive))).then(() => undefined);

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => void flushAll(true));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void flushAll(true);
    });
  }

  return {
    async getItem(name) {
      if (typeof window === 'undefined') return null;
      let data: unknown;
      try {
        await ensureLocalImport();
        ({ data } = await apiJson<{ data: unknown }>(stateRoute(name)));
      } catch (error) {
        // The store keeps its defaults and never saves over the database (see above).
        if (!loadFailureShown) {
          loadFailureShown = true;
          toast({
            title: SAVED_STATE_TOAST_TEXT.loadFailed,
            body: SAVED_STATE_TOAST_TEXT.loadFailedBody,
            tone: 'danger',
          });
        }
        throw error;
      }
      const value = data === null || data === undefined ? null : JSON.stringify(data);
      loaded.add(name);
      if (value !== null) lastSaved.set(name, value);
      return value;
    },

    setItem(name, value) {
      if (!loaded.has(name)) return;
      pending.set(name, value);
      schedule(name, debounceMs);
    },

    async removeItem(name) {
      pending.delete(name);
      clearTimeout(timers.get(name));
      lastSaved.delete(name);
      await apiJson<void>(stateRoute(name), { method: 'DELETE' }).catch(() => undefined);
    },

    flush: () => flushAll(),
  };
}

/** The app's shared instance. */
export const serverStateStorage = createServerStateStorage();

/** For `persist({ storage })`: the database-backed storage with JSON (de)serialization. */
export const serverJsonStorage = <S>() => createJSONStorage<S>(() => serverStateStorage);
