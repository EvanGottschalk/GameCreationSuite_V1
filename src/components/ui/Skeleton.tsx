import type { ReactNode } from 'react';
import { SKELETON_TEXT } from '@config/ui_config';
import { cn } from '@/lib/cn';

/** One placeholder block. Size and shape come from `className`. Pulses unless motion is reduced. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('rounded-tile bg-surface-raised motion-safe:animate-pulse', className)}
    />
  );
}

/**
 * Wraps placeholder blocks while something loads. Screen readers hear "Loading…" once instead
 * of the empty blocks.
 */
export function SkeletonGroup({
  children,
  className,
  label = SKELETON_TEXT.loading,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div role="status" aria-label={label} aria-busy className={className}>
      {children}
    </div>
  );
}
