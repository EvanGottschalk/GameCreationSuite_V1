import type { SerializedDockview } from 'dockview-react';
import { LAYOUT_SIGNATURE_RATIO_STEP } from '@config/panel_config';

type Node = SerializedDockview['grid']['root'];
type GroupPanelViewState = Exclude<Node['data'], Node[]>;

function roundRatio(ratio: number): number {
  return Math.round(ratio / LAYOUT_SIGNATURE_RATIO_STEP) * LAYOUT_SIGNATURE_RATIO_STEP;
}

function nodeSignature(node: Node): string {
  if (node.type === 'leaf') return `[${(node.data as GroupPanelViewState).views.join(',')}]`;
  const children = node.data as Node[];
  const total = children.reduce((sum, c) => sum + (c.size ?? 0), 0) || 1;
  return `(${children
    .map((c) => `${nodeSignature(c)}@${roundRatio((c.size ?? 0) / total).toFixed(2)}`)
    .join('|')})`;
}

/**
 * A size-independent fingerprint of a layout: which panels sit together, how groups are split,
 * and each split's proportions (rounded). Two layouts with the same signature look the same to
 * the user, so resizing the browser window or switching tabs does not count as a change.
 */
export function layoutSignature(layout: SerializedDockview): string {
  const floating = (layout.floatingGroups ?? [])
    .map((f) =>
      f.data ? f.data.views.join(',') : f.grid ? nodeSignature(f.grid.root as Node) : '',
    )
    .sort()
    .join(';');
  return `${layout.grid.orientation}:${nodeSignature(layout.grid.root as Node)}~${floating}`;
}
