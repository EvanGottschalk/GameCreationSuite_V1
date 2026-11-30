'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DEVICE_PREVIEW_TEXT, PREVIEW_FRAME_PADDING, PREVIEW_MAX_SCALE } from '@config/game_config';
import { frameScale } from './devicePreviewStore';

/**
 * Shows a `width`×`height` frame (its real CSS size) scaled down to fit the available space, with
 * its scale underneath. The frame keeps its real size inside, so the game sees a true viewport.
 */
export function ScaledFrame({
  width,
  height,
  caption,
  children,
}: {
  width: number;
  height: number;
  caption: string;
  children: ReactNode;
}) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const measure = () =>
      setScale(
        frameScale(
          width,
          height,
          area.clientWidth - PREVIEW_FRAME_PADDING * 2,
          area.clientHeight - PREVIEW_FRAME_PADDING * 2,
          PREVIEW_MAX_SCALE,
        ),
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [width, height]);

  return (
    <figure className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={areaRef} className="relative min-h-0 flex-1 overflow-hidden">
        <div
          className="absolute top-1/2 left-1/2"
          style={{
            width,
            height,
            transform: `translate(-50%, -50%) scale(${scale})`,
            visibility: scale > 0 ? 'visible' : 'hidden',
          }}
        >
          {children}
        </div>
      </div>
      <figcaption className="shrink-0 pb-1 text-center text-xs text-fg-muted">
        {DEVICE_PREVIEW_TEXT.caption(caption, Math.round(scale * 100))}
      </figcaption>
    </figure>
  );
}
