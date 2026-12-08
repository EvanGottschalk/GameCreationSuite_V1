'use client';

import { X } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { TAG_INPUT_TEXT } from '@config/projects_config';
import { cn } from '@/lib/cn';

export interface TagInputProps {
  label: string;
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  help?: string;
  maxTags: number;
  maxLength: number;
}

/**
 * Text field that turns entries into removable tag chips. Enter or a comma adds a tag; Backspace in
 * an empty field removes the last one. Tags are lowercased and de-duplicated.
 */
export function TagInput({
  label,
  value,
  onChange,
  placeholder,
  help,
  maxTags,
  maxLength,
}: TagInputProps) {
  const [draft, setDraft] = useState('');
  const inputId = useId();
  const helpId = useId();
  const full = value.length >= maxTags;

  /** Adds every non-empty, new tag in `texts` in a single change. */
  const addTags = (texts: string[]) => {
    const next = [...value];
    for (const text of texts) {
      const tag = text.trim().toLowerCase();
      if (tag && !next.includes(tag) && next.length < maxTags) next.push(tag);
    }
    if (next.length !== value.length) onChange(next);
  };

  const commit = (text: string) => {
    setDraft('');
    addTags([text]);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit(draft);
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <div
        className={cn(
          'flex min-h-9 flex-wrap items-center gap-1.5 rounded-input border border-line',
          'bg-surface-raised px-2 py-1 transition-colors duration-fast',
          'hover:border-line-strong has-[input:focus-visible]:border-accent',
          'has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-focus',
        )}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex h-6 items-center gap-1 rounded-input bg-accent-soft pr-0.5 pl-2 text-xs text-fg"
          >
            {tag}
            <button
              type="button"
              aria-label={TAG_INPUT_TEXT.remove(tag)}
              onClick={() => onChange(value.filter((t) => t !== tag))}
              className="inline-flex size-5 items-center justify-center rounded-input text-fg-muted hover:text-fg"
            >
              <X size={12} aria-hidden />
            </button>
          </span>
        ))}
        <input
          id={inputId}
          value={draft}
          maxLength={maxLength}
          disabled={full}
          placeholder={full ? undefined : placeholder}
          aria-describedby={helpId}
          onChange={(e) => {
            // Pasted "a, b, c": add the finished parts, keep typing the last one.
            const parts = e.target.value.split(',');
            if (parts.length > 1) addTags(parts.slice(0, -1));
            setDraft(parts[parts.length - 1]);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => commit(draft)}
          className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm text-fg outline-none placeholder:text-fg-faint"
        />
      </div>
      <p id={helpId} className="text-xs text-fg-muted">
        {full ? TAG_INPUT_TEXT.limitReached(maxTags) : help}
      </p>
    </div>
  );
}
