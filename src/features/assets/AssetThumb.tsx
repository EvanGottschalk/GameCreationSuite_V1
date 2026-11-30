'use client';

import { Clapperboard, FileText, Play } from 'lucide-react';
import { fileUrl } from '@/lib/files/fileClient';
import { cn } from '@/lib/cn';
import type { Asset } from '@/lib/schemas/asset';

/**
 * A small visual for an asset: the image, a video's first frame, or a note's opening lines.
 * Decorative (the surrounding control carries the name).
 */
export function AssetThumb({ asset, className }: { asset: Asset; className?: string }) {
  const base = cn('relative overflow-hidden bg-surface-sunken', className);

  if (asset.kind === 'text') {
    return (
      <div aria-hidden className={cn(base, 'flex flex-col gap-1.5 p-2.5')}>
        <FileText size={14} className="shrink-0 text-accent" />
        <p className="line-clamp-4 text-xs leading-snug text-fg-muted">{asset.text}</p>
      </div>
    );
  }
  if (asset.file && asset.kind === 'image') {
    return (
      <div aria-hidden className={base}>
        {/* eslint-disable-next-line @next/next/no-img-element -- user files from /api/files */}
        <img
          src={fileUrl(asset.file.key)}
          alt=""
          loading="lazy"
          className="size-full object-cover"
        />
      </div>
    );
  }
  if (asset.file && asset.kind === 'video') {
    return (
      <div aria-hidden className={base}>
        <video
          src={fileUrl(asset.file.key)}
          muted
          playsInline
          preload="metadata"
          className="size-full object-cover"
        />
        <span className="absolute right-1.5 bottom-1.5 flex size-5 items-center justify-center rounded-full bg-overlay text-fg">
          <Play size={10} fill="currentColor" />
        </span>
      </div>
    );
  }
  return (
    <div aria-hidden className={cn(base, 'flex items-center justify-center text-fg-faint')}>
      <Clapperboard size={18} />
    </div>
  );
}
