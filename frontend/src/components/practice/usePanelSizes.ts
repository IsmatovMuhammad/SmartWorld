import { useCallback } from 'react';
import type { CSSProperties } from 'react';
import { useSavedState } from '../../lib/savedState';

/** The panels around the code whose size the student can change. */
export type PanelName = 'explorer' | 'task' | 'output';

/** Pixels: the width of explorer and task, the height of output. A panel left out has its usual size. */
type PanelSizes = Partial<Record<PanelName, number>>;

export type ResizePanel = (panel: PanelName, size: number | undefined) => void;

/**
 * The sizes the student chose, the same for every task and remembered in this browser. They reach the panels as CSS
 * variables: put `style` on the window, and a panel reads its own, e.g. `lg:w-[var(--explorer-size,15rem)]`.
 */
export function usePanelSizes() {
  const [sizes, setSizes] = useSavedState<PanelSizes>('practice_panels', () => ({}));
  const resize = useCallback<ResizePanel>((panel, size) => setSizes((old) => ({ ...old, [panel]: size })), [setSizes]);
  const style = Object.fromEntries(
    Object.entries(sizes)
      .filter(([, size]) => typeof size === 'number')
      .map(([panel, size]) => [`--${panel}-size`, `${size}px`]),
  ) as CSSProperties;
  return { style, resize };
}
