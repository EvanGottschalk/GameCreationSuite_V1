import type { Metadata, Viewport } from 'next';
import { PlayView } from '@/features/play/PlayView';

export const metadata: Metadata = { robots: { index: false } };
// Fill the screen on phones, including under notches (the game keeps its HUD clear of them).
export const viewport: Viewport = { viewportFit: 'cover', userScalable: false };

/** The running game for a project (shown alone, and inside the Device Preview). */
export default async function PlayPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <PlayView projectId={projectId} />;
}
