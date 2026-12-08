'use client';

import { useEffect } from 'react';
import { useAssetStore } from '@/features/assets/assetStore';
import { useProjectStore } from './projectStore';

/** Starts loading the project and asset lists (each only once). Failures show through `useProjectDataError`. */
export function useLoadProjectData() {
  useEffect(() => {
    useProjectStore.getState().ensureLoaded();
    useAssetStore.getState().ensureLoaded();
  }, []);
}

/** Why the project or asset list couldn't be loaded, or null. */
export function useProjectDataError(): string | null {
  const projectError = useProjectStore((s) => s.error);
  const assetError = useAssetStore((s) => s.error);
  return projectError ?? assetError;
}

/** Loads again whichever of the two lists failed. Rejects if one still fails. */
export function retryProjectData(): Promise<unknown> {
  return Promise.all([useProjectStore.getState().load(), useAssetStore.getState().load()]);
}
