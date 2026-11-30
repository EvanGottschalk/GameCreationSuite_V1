'use client';

import { useState, type FormEvent } from 'react';
import { ASSET_LIMITS, ASSET_TOAST_TEXT, REFERENCE_BOARD_TEXT } from '@config/assets_config';
import { PROJECT_LIMITS } from '@config/projects_config';
import { Button } from '@/components/ui/Button';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { TagInput } from '@/components/ui/TagInput';
import type { Project } from '@/lib/schemas/project';
import { toast } from '@/stores/toastStore';
import { NO_CATEGORY } from './assetQuery';
import { useAssetStore } from './assetStore';
import { categoryOptions, useCategories } from './hooks';

const text = REFERENCE_BOARD_TEXT;
const FORM_ID = 'add-note-form';

/** Adds a text note to the Reference Board. */
export function AddNoteDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const { list } = useCategories(project);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [categoryId, setCategoryId] = useState(NO_CATEGORY);
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) {
      setError(text.noteTextRequired);
      return;
    }
    setSaving(true);
    try {
      const note = await useAssetStore.getState().addNote({
        projectId: project.id,
        title,
        text: body,
        categoryId: categoryId === NO_CATEGORY ? null : categoryId,
        tags,
      });
      toast({ title: ASSET_TOAST_TEXT.noteAdded, body: note.name, tone: 'success' });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={text.noteTitle}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button variant="primary" type="submit" form={FORM_ID} disabled={saving}>
            {text.saveNote}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextAreaField
          label={text.noteTextLabel}
          placeholder={text.noteTextPlaceholder}
          value={body}
          rows={6}
          maxLength={ASSET_LIMITS.textMax}
          error={error}
          autoFocus
          onChange={(e) => {
            setBody(e.target.value);
            setError(undefined);
          }}
        />
        <TextField
          label={text.noteNameLabel}
          help={text.noteNameHelp}
          value={title}
          maxLength={ASSET_LIMITS.nameMax}
          onChange={(e) => setTitle(e.target.value)}
        />
        <SelectField
          label={text.categoryLabel}
          value={categoryId}
          options={categoryOptions(list, NO_CATEGORY)}
          onChange={(e) => setCategoryId(e.target.value)}
        />
        <TagInput
          label={text.tagsLabel}
          placeholder={text.tagsPlaceholder}
          value={tags}
          onChange={setTags}
          maxTags={PROJECT_LIMITS.tagsMax}
          maxLength={PROJECT_LIMITS.tagMax}
        />
      </form>
    </Modal>
  );
}
