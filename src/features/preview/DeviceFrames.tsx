'use client';

import {
  DESKTOP_TITLEBAR,
  DEVICE_PREVIEW_TEXT,
  NOTCH_GAP,
  NOTCH_WIDTH,
  PHONE_BEZEL,
  PHONE_COLORS,
  WINDOW_DOT_COLORS,
  type PhonePreset,
} from '@config/game_config';
import { playQuery, rotateInsets } from '@/game/playParams';

// The game shown in an on-screen phone and an on-screen desktop window. Each frame is an iframe of
// /play/<projectId> at the device's real CSS size, with the profile forced by the query.

/** The iframe's sandbox: scripts, and the app's own origin (for the manifest and files). */
const SANDBOX = 'allow-scripts allow-same-origin';

export function phoneSize(phone: PhonePreset, landscape: boolean) {
  const w = landscape ? phone.height : phone.width;
  const h = landscape ? phone.width : phone.height;
  return {
    viewport: { width: w, height: h },
    outer: { width: w + PHONE_BEZEL * 2, height: h + PHONE_BEZEL * 2 },
  };
}

export function PhoneFrame({
  phone,
  landscape,
  src,
  reloadKey,
}: {
  phone: PhonePreset;
  landscape: boolean;
  src: string;
  reloadKey: number;
}) {
  const { viewport, outer } = phoneSize(phone, landscape);
  const safe = landscape ? rotateInsets(phone.safe) : phone.safe;
  const notchDepth = Math.max(0, phone.safe.top - NOTCH_GAP);
  const notchLength = phone.width * NOTCH_WIDTH;
  return (
    <div
      className="relative"
      style={{
        width: outer.width,
        height: outer.height,
        padding: PHONE_BEZEL,
        borderRadius: phone.radius + PHONE_BEZEL,
        background: PHONE_COLORS.bezel,
      }}
    >
      <iframe
        key={reloadKey}
        title={DEVICE_PREVIEW_TEXT.phoneFrame(phone.label, landscape)}
        src={`${src}?${playQuery('mobile', safe)}`}
        sandbox={SANDBOX}
        data-device="phone"
        className="block border-0 bg-black"
        style={{ width: viewport.width, height: viewport.height, borderRadius: phone.radius }}
      />
      {notchDepth > 0 && (
        // The notch sits in the top safe area (the left one when turned sideways).
        <span
          aria-hidden
          className="pointer-events-none absolute rounded-full"
          style={
            landscape
              ? {
                  left: PHONE_BEZEL + NOTCH_GAP / 2,
                  top: '50%',
                  width: notchDepth,
                  height: notchLength,
                  transform: 'translateY(-50%)',
                  background: PHONE_COLORS.notch,
                }
              : {
                  top: PHONE_BEZEL + NOTCH_GAP / 2,
                  left: '50%',
                  width: notchLength,
                  height: notchDepth,
                  transform: 'translateX(-50%)',
                  background: PHONE_COLORS.notch,
                }
          }
        />
      )}
    </div>
  );
}

export function DesktopFrame({
  width,
  height,
  label,
  src,
  reloadKey,
}: {
  width: number;
  height: number;
  label: string;
  src: string;
  reloadKey: number;
}) {
  return (
    <div
      className="flex flex-col overflow-hidden rounded-tile border border-line-strong bg-surface-raised shadow-lg"
      style={{ width, height: height + DESKTOP_TITLEBAR }}
    >
      <div
        className="flex shrink-0 items-center gap-3 border-b border-line px-3"
        style={{ height: DESKTOP_TITLEBAR }}
      >
        <span className="flex gap-1.5" aria-hidden>
          {WINDOW_DOT_COLORS.map((color) => (
            <span key={color} className="size-3 rounded-full" style={{ background: color }} />
          ))}
        </span>
        <span className="min-w-0 flex-1 truncate rounded-control bg-surface-sunken px-3 py-1 text-center text-sm text-fg-muted">
          {DEVICE_PREVIEW_TEXT.addressBar(src)}
        </span>
      </div>
      <iframe
        key={reloadKey}
        title={DEVICE_PREVIEW_TEXT.desktopFrame(label)}
        src={`${src}?${playQuery('desktop')}`}
        sandbox={SANDBOX}
        data-device="desktop"
        className="block border-0 bg-black"
        style={{ width, height }}
      />
    </div>
  );
}
