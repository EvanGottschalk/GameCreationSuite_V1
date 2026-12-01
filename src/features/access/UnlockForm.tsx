'use client';

import { useState, type FormEvent } from 'react';
import { UNLOCK_API_ROUTE, UNLOCK_TEXT } from '@config/data_config';
import { SITE_NAME } from '@config/site_metadata';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';

/** Asks for the site's password, then continues to `next`. */
export function UnlockForm({ next }: { next: string }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch(UNLOCK_API_ROUTE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        // A full load, so the proxy sees the new cookie on every request from here on.
        window.location.assign(next);
        return;
      }
      setError(res.status === 401 ? UNLOCK_TEXT.wrong : UNLOCK_TEXT.failed);
    } catch {
      setError(UNLOCK_TEXT.failed);
    }
    setBusy(false);
  }

  return (
    <form
      onSubmit={submit}
      className="flex w-full max-w-sm flex-col gap-5 rounded-panel border border-line bg-surface-raised p-6 shadow-panel"
    >
      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-medium text-accent">{SITE_NAME}</p>
        <h1 className="font-display text-xl font-semibold text-fg">{UNLOCK_TEXT.title}</h1>
        <p className="text-sm text-fg-muted">{UNLOCK_TEXT.body}</p>
      </div>
      <TextField
        label={UNLOCK_TEXT.label}
        type="password"
        autoComplete="current-password"
        autoFocus
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={error}
      />
      <Button type="submit" variant="primary" disabled={busy || !password}>
        {busy ? UNLOCK_TEXT.checking : UNLOCK_TEXT.submit}
      </Button>
    </form>
  );
}
