'use client';

import { CloudOff } from 'lucide-react';
import { useState } from 'react';
import { LOAD_ERROR_TEXT } from '@config/ui_config';
import { Button } from '@/components/ui/Button';
import { EmptyState } from './EmptyState';

/**
 * Shown instead of a page's content when its data couldn't be loaded: what went wrong (the
 * error's own message) and a button to try again.
 */
export function LoadErrorState({
  message,
  onRetry,
  title = LOAD_ERROR_TEXT.title,
}: {
  message: string;
  onRetry: () => Promise<unknown> | void;
  title?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div role="alert" className="flex flex-1">
      <EmptyState
        icon={<CloudOff size={20} aria-hidden className="text-danger" />}
        title={title}
        body={message}
        actions={
          <Button
            variant="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onRetry();
              } catch {
                // The error shows through the store again.
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? LOAD_ERROR_TEXT.retrying : LOAD_ERROR_TEXT.retry}
          </Button>
        }
      />
    </div>
  );
}
