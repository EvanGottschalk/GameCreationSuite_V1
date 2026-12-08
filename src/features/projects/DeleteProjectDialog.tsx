'use client';

import { DELETE_PROJECT_TEXT } from '@config/projects_config';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { Project } from '@/lib/schemas/project';
import { deleteProjectWithUndo } from '@/features/assets/projectAssets';

export interface DeleteProjectDialogProps {
  project: Project | null;
  onClose: () => void;
  onDeleted?: () => void;
}

/** Confirms and deletes a project, with an Undo toast. */
export function DeleteProjectDialog({ project, onClose, onDeleted }: DeleteProjectDialogProps) {
  if (!project) return null;
  return (
    <Modal
      open
      onClose={onClose}
      title={DELETE_PROJECT_TEXT.title(project.name)}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {DELETE_PROJECT_TEXT.cancel}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              deleteProjectWithUndo(project);
              onClose();
              onDeleted?.();
            }}
          >
            {DELETE_PROJECT_TEXT.confirm}
          </Button>
        </>
      }
    >
      <p>{DELETE_PROJECT_TEXT.body}</p>
    </Modal>
  );
}
