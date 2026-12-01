import { GAME_TEXT, PLAY_PAGE_COLORS } from '@config/game_config';
import { BUNDLE_FILES } from '@config/export_config';
import type { GameManifest } from '@/lib/game/manifest';
import { detectProfile, needsRotation, parsePlayParams } from '../playParams';
import type { GameTemplate } from '../types';

// Starts an exported game (web build or Capacitor app) without the app around it: reads the
// bundled manifest, picks the profile, keeps clear of safe areas, asks to rotate when needed, and
// registers the service worker in the web build. The /play page does the same inside the app.

function rotateOverlay(text: string): HTMLDivElement {
  const el = document.createElement('div');
  el.setAttribute('role', 'alert');
  el.textContent = text;
  Object.assign(el.style, {
    position: 'fixed',
    inset: '0',
    display: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
    textAlign: 'center',
    font: '16px system-ui, sans-serif',
    color: PLAY_PAGE_COLORS.text,
    background: PLAY_PAGE_COLORS.overlay,
    zIndex: '10',
  });
  return el;
}

export async function boot(template: GameTemplate): Promise<void> {
  const root = document.getElementById('game');
  if (!root) return;
  const res = await fetch(`./${BUNDLE_FILES.manifest}`);
  const manifest = (await res.json()) as GameManifest;
  const params = parsePlayParams(window.location.search);
  const profile =
    params.profile ??
    detectProfile({
      coarsePointer: window.matchMedia('(pointer: coarse)').matches,
      canHover: window.matchMedia('(hover: hover)').matches,
    });
  root.dataset.profile = profile;

  if (profile === 'mobile' && manifest.profiles.mobile.safeArea) {
    Object.assign(root.style, {
      paddingTop: 'env(safe-area-inset-top)',
      paddingRight: 'env(safe-area-inset-right)',
      paddingBottom: 'env(safe-area-inset-bottom)',
      paddingLeft: 'env(safe-area-inset-left)',
      boxSizing: 'border-box',
    });
  }
  const host = document.createElement('div');
  host.style.width = '100%';
  host.style.height = '100%';
  root.append(host);

  if (profile === 'mobile') {
    const orientation = manifest.profiles.mobile.orientation;
    const overlay = rotateOverlay(GAME_TEXT.rotate(GAME_TEXT.orientationWords[orientation]));
    root.append(overlay);
    const check = () => {
      overlay.style.display = needsRotation(orientation, window.innerWidth, window.innerHeight)
        ? 'flex'
        : 'none';
    };
    check();
    window.addEventListener('resize', check);
  }

  template.mount(host, {
    manifest,
    profile,
    onReady: ({ assets }) => {
      root.dataset.state = 'running';
      root.dataset.assets = assets.join(',');
    },
  });

  if (document.documentElement.dataset.sw && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.register(`./${BUNDLE_FILES.serviceWorker}`);
  }
}
