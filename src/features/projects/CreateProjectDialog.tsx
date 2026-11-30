'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import {
  COMING_SOON_LABEL,
  DEFAULT_GAME_TYPE,
  GAME_TYPES,
  PLATFORM_FOCUSES,
  type GameTypeId,
  type PlatformFocusId,
} from '@config/game_platform_config';
import { CREATE_PROJECT_TEXT, PROJECT_LIMITS, PROJECT_TOAST_TEXT } from '@config/projects_config';
import { projectRoutes } from '@config/routes_config';
import { Button } from '@/components/ui/Button';
import { ChoiceCards } from '@/components/ui/ChoiceCards';
import { TextAreaField, TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { TagInput } from '@/components/ui/TagInput';
import { toast } from '@/stores/toastStore';
import { useProjectStore } from './projectStore';

const text = CREATE_PROJECT_TEXT;
const FORM_ID = 'create-project-form';

export const gameTypeOptions = GAME_TYPES.map((t) => ({
  value: t.id,
  label: t.label,
  description: t.description,
  disabled: !t.available,
  badge: t.available ? undefined : COMING_SOON_LABEL,
}));

export const platformFocusOptions = PLATFORM_FOCUSES.map((f) => ({
  value: f.id,
  label: f.label,
  description: f.description,
}));

interface Errors {
  name?: string;
  platformFocus?: string;
}

function CreateProjectForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useProjectStore((s) => s.create);
  const setActive = useProjectStore((s) => s.setActive);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [gameType, setGameType] = useState<GameTypeId>(DEFAULT_GAME_TYPE);
  // No default: the plan requires an explicit choice.
  const [platformFocus, setPlatformFocus] = useState<PlatformFocusId | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {
      name: name.trim() ? undefined : text.nameRequired,
      platformFocus: platformFocus ? undefined : text.platformRequired,
    };
    setErrors(next);
    if (next.name || next.platformFocus || !platformFocus) return;

    setBusy(true);
    try {
      const project = await create({
        name: name.trim(),
        description: description.trim(),
        tags,
        gameType,
        platformFocus,
      });
      setActive(project.id);
      toast({ title: PROJECT_TOAST_TEXT.created, body: project.name, tone: 'success' });
      onClose();
      router.push(projectRoutes.workspace(project.id));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={text.title}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button variant="primary" type="submit" form={FORM_ID} disabled={busy}>
            {text.submit}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <TextField
          label={text.nameLabel}
          placeholder={text.namePlaceholder}
          value={name}
          maxLength={PROJECT_LIMITS.nameMax}
          error={errors.name}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            setErrors((x) => ({ ...x, name: undefined }));
          }}
        />
        <TextAreaField
          label={text.descriptionLabel}
          placeholder={text.descriptionPlaceholder}
          help={text.descriptionHelp}
          value={description}
          maxLength={PROJECT_LIMITS.descriptionMax}
          rows={3}
          onChange={(e) => setDescription(e.target.value)}
        />
        <ChoiceCards
          label={text.gameTypeLabel}
          options={gameTypeOptions}
          value={gameType}
          onChange={setGameType}
        />
        <ChoiceCards
          label={text.platformLabel}
          options={platformFocusOptions}
          value={platformFocus}
          help={text.platformHelp}
          error={errors.platformFocus}
          onChange={(value) => {
            setPlatformFocus(value);
            setErrors((x) => ({ ...x, platformFocus: undefined }));
          }}
        />
        <TagInput
          label={text.tagsLabel}
          placeholder={text.tagsPlaceholder}
          help={text.tagsHelp}
          value={tags}
          onChange={setTags}
          maxTags={PROJECT_LIMITS.tagsMax}
          maxLength={PROJECT_LIMITS.tagMax}
        />
      </form>
    </Modal>
  );
}

/** Create Project dialog. On create, the project opens in the Workspace. */
export function CreateProjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Mounting only while open gives every opening a fresh, empty form.
  return open ? <CreateProjectForm onClose={onClose} /> : null;
}
