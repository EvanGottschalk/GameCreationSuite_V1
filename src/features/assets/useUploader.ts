'use client';

import { useCallback, useState } from 'react';
import { ASSET_TOAST_TEXT } from '@config/assets_config';
import { toast } from '@/stores/toastStore';
import { useAssetStore } from './assetStore';

/** Uploads files for a project and reports the result in toasts. */
export function useUploader(projectId: string) {
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      setUploading(true);
      try {
        const { uploaded, failed } = await useAssetStore.getState().uploadFiles(projectId, files);
        if (uploaded.length) {
          toast({ title: ASSET_TOAST_TEXT.uploaded(uploaded.length), tone: 'success' });
        }
        for (const f of failed) {
          toast({
            title: ASSET_TOAST_TEXT.uploadFailed,
            body: `${f.name}: ${f.error}`,
            tone: 'danger',
          });
        }
      } finally {
        setUploading(false);
      }
    },
    [projectId],
  );

  return { upload, uploading };
}
