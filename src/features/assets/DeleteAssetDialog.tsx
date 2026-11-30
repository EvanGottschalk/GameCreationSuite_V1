'use client';

import { ASSET_TOAST_TEXT, DELETE_ASSET_TEXT } from '@config/assets_config';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { Asset } from '@/lib/schemas/asset';
import { toast } from '@/stores/toastStore';
import { useAssetStore } from './assetStore';

/** Confirms and deletes one asset (and its file, if nothing else uses it). */
export function DeleteAssetDialog({
  asset,
  onClose,
}: {
  asset: Asset | null;
  onClose: () => void;
}) {
  if (!asset) return null;
  return (
    <Modal
      open
      onClose={onClose}
      title={DELETE_ASSET_TEXT.title(asset.name)}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {DELETE_ASSET_TEXT.cancel}
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              await useAssetStore.getState().remove([asset.id]);
              toast({ title: ASSET_TOAST_TEXT.deleted, body: asset.name });
              onClose();
            }}
          >
            {DELETE_ASSET_TEXT.confirm}
          </Button>
        </>
      }
    >
      <p>{DELETE_ASSET_TEXT.body}</p>
    </Modal>
  );
}
