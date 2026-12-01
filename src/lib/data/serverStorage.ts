import { createJSONStorage, type StateStorage } from 'zustand/middleware';
import { DOCUMENT_SAVE_DEBOUNCE_MS, stateRoute } from '@config/data_config';
import { apiJson } from './apiClient';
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
): StateStorage & { flush(): Promise<void> } {
  const loaded = new Set<string>();
  const lastSaved = new Map<string, string>();
  const pending = new Map<string, string>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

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
    } catch {
      // Not saved: forget it was, so the next change sends the whole state again.
      lastSaved.delete(name);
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
      await ensureLocalImport();
      const { data } = await apiJson<{ data: unknown }>(stateRoute(name));
      const value = data === null || data === undefined ? null : JSON.stringify(data);
      loaded.add(name);
      if (value !== null) lastSaved.set(name, value);
      return value;
    },

    setItem(name, value) {
      if (!loaded.has(name)) return;
      pending.set(name, value);
      clearTimeout(timers.get(name));
      timers.set(
        name,
        setTimeout(() => void send(name), debounceMs),
      );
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
