'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { MODAL_TEXT } from '@config/ui_config';
import { cn } from '@/lib/cn';
import { IconButton } from './IconButton';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Wider dialog for forms. */
  wide?: boolean;
}

/** Native <dialog>: focus trapping, Escape to close, and inert background come from the browser. */
export function Modal({ open, onClose, title, children, footer, wide = false }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        // Clicking the backdrop (the dialog element itself, outside the content) closes it.
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        'm-auto max-h-[calc(100dvh-2rem)] rounded-dialog border border-line bg-surface p-0 text-fg',
        'shadow-panel backdrop:bg-overlay',
        wide ? 'w-[min(36rem,calc(100vw-2rem))]' : 'w-[min(28rem,calc(100vw-2rem))]',
      )}
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div className="flex items-start justify-between gap-4 p-5 pb-4">
          <h2 id={titleId} className="font-display text-lg font-semibold">
            {title}
          </h2>
          <IconButton label={MODAL_TEXT.close} icon={<X size={16} />} onClick={onClose} />
        </div>
        <div className="min-h-0 overflow-y-auto px-5 pb-1 text-sm leading-relaxed text-fg-muted">
          {children}
        </div>
        {footer && <div className="flex justify-end gap-2 p-5 pt-4">{footer}</div>}
      </div>
    </dialog>
  );
}
