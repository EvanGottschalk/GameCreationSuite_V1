'use client';

import { useState, type FormEvent } from 'react';
import {
  PRESET_DIALOG_TEXT,
  PRESET_NAME_MAX_LENGTH,
  PRESET_TOAST_TEXT,
} from '@config/panel_config';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { withUndo } from '@/lib/undo';
import { toast } from '@/stores/toastStore';
import { presetNameError, useLayoutStore } from './layoutStore';
import type { DockController } from './useDockController';

export type PresetDialog =
  { kind: 'save' } | { kind: 'rename'; id: string } | { kind: 'delete'; id: string } | null;

interface NameFormProps {
  title: string;
  submitLabel: string;
  initialName: string;
  ignoreId?: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
}

function NameForm({ title, submitLabel, initialName, ignoreId, onSubmit, onClose }: NameFormProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string>();
  const formId = `preset-name-${ignoreId ?? 'new'}`;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = presetNameError(name, useLayoutStore.getState().userPresets, ignoreId);
    if (problem) {
      setError(problem);
      return;
    }
    onSubmit(name.trim());
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {PRESET_DIALOG_TEXT.cancel}
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        <TextField
          label={PRESET_DIALOG_TEXT.nameLabel}
          placeholder={PRESET_DIALOG_TEXT.namePlaceholder}
          help={PRESET_DIALOG_TEXT.nameHelp}
          error={error}
          value={name}
          maxLength={PRESET_NAME_MAX_LENGTH}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            setError(undefined);
          }}
        />
      </form>
    </Modal>
  );
}

export interface PresetDialogsProps {
  dialog: PresetDialog;
  onClose: () => void;
  /** Needed only for "save" (it snapshots the dock). Settings → Workspace renames and deletes without one. */
  dock?: DockController;
}

/** Save-as, rename, and delete dialogs for layout presets. */
export function PresetDialogs({ dialog, onClose, dock }: PresetDialogsProps) {
  const userPresets = useLayoutStore((s) => s.userPresets);
  if (!dialog) return null;

  if (dialog.kind === 'save' && dock) {
    return (
      <NameForm
        title={PRESET_DIALOG_TEXT.saveTitle}
        submitLabel={PRESET_DIALOG_TEXT.save}
        initialName=""
        onClose={onClose}
        onSubmit={(name) => {
          const layout = dock.snapshot();
          if (layout) useLayoutStore.getState().addUserPreset(name, layout);
          toast({ title: PRESET_TOAST_TEXT.saved, body: name, tone: 'success' });
          onClose();
        }}
      />
    );
  }

  if (dialog.kind === 'save') return null;
  const preset = userPresets.find((p) => p.id === dialog.id);
  if (!preset) return null;

  if (dialog.kind === 'rename') {
    return (
      <NameForm
        title={PRESET_DIALOG_TEXT.renameTitle}
        submitLabel={PRESET_DIALOG_TEXT.rename}
        initialName={preset.name}
        ignoreId={preset.id}
        onClose={onClose}
        onSubmit={(name) => {
          useLayoutStore.getState().renameUserPreset(preset.id, name);
          toast({ title: PRESET_TOAST_TEXT.renamed, body: name });
          onClose();
        }}
      />
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={PRESET_DIALOG_TEXT.deleteTitle(preset.name)}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {PRESET_DIALOG_TEXT.cancel}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              const state = useLayoutStore.getState();
              const index = state.userPresets.findIndex((p) => p.id === preset.id);
              const was = {
                default: state.defaultPresetId === preset.id,
                active: state.activePresetId === preset.id,
              };
              state.deleteUserPreset(preset.id);
              withUndo({
                title: PRESET_TOAST_TEXT.deleted,
                body: preset.name,
                undo: () => useLayoutStore.getState().restoreUserPreset(preset, index, was),
              });
              onClose();
            }}
          >
            {PRESET_DIALOG_TEXT.deleteConfirm}
          </Button>
        </>
      }
    >
      <p>{PRESET_DIALOG_TEXT.deleteBody}</p>
    </Modal>
  );
}
