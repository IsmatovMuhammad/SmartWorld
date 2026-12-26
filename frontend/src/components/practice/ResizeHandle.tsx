import React, { useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import type { PanelName, ResizePanel } from './usePanelSizes';

const KEY_STEP = 24;

/**
 * Where the panel is, seen from its line, how small it may become, and how much must be left for the code beside it.
 * `grow` is the direction that makes the panel bigger: 1 is right, -1 is left or up.
 */
const PANELS: Record<PanelName, { vertical: boolean; before: boolean; grow: 1 | -1; min: number; keepForCode: number }> = {
  explorer: { vertical: true, before: true, grow: 1, min: 160, keepForCode: 320 },
  task: { vertical: true, before: false, grow: -1, min: 200, keepForCode: 320 },
  output: { vertical: false, before: false, grow: -1, min: 80, keepForCode: 100 },
};

/**
 * The line between two parts of the practice window. Drag it to make the panel smaller or bigger, double-click it to get
 * the usual size back; the arrow keys work too. It must stand right between the panel and the code. Wide screens only:
 * on a phone the parts are in one column.
 */
export const ResizeHandle: React.FC<{ panel: PanelName; onResize: ResizePanel; className?: string }> = ({ panel, onResize, className = 'bg-white/40' }) => {
  const { t } = useLanguage();
  const { vertical, before, grow, min, keepForCode } = PANELS[panel];
  const start = useRef({ pointer: 0, size: 0, max: 0 });

  const measure = (line: HTMLElement) => {
    const lengthOf = (el: Element | null) => (el ? el.getBoundingClientRect()[vertical ? 'width' : 'height'] : 0);
    const [box, code] = before ? [line.previousElementSibling, line.nextElementSibling] : [line.nextElementSibling, line.previousElementSibling];
    const size = lengthOf(box);
    return { size, max: size + lengthOf(code) - keepForCode };
  };
  const apply = (size: number, max: number) => onResize(panel, Math.round(Math.max(min, Math.min(size, max))));
  const pointerOf = (e: React.PointerEvent) => (vertical ? e.clientX : e.clientY);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault(); // Otherwise the drag selects the text around the line.
    // The line keeps getting the moves even when the mouse is faster than it.
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { pointer: pointerOf(e), ...measure(e.currentTarget) };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { pointer, size, max } = start.current;
    apply(size + (pointerOf(e) - pointer) * grow, max);
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const move = { [vertical ? 'ArrowRight' : 'ArrowDown']: KEY_STEP, [vertical ? 'ArrowLeft' : 'ArrowUp']: -KEY_STEP }[e.key];
    if (!move) return;
    e.preventDefault();
    const { size, max } = measure(e.currentTarget);
    apply(size + move * grow, max);
  };

  return (
    <div
      role="separator"
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      aria-label={t('practice.resize')}
      title={t('practice.resize')}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onDoubleClick={() => onResize(panel, undefined)}
      onKeyDown={onKeyDown}
      // The line is thin; the invisible "before" around it is what the mouse catches.
      className={`relative z-10 shrink-0 touch-none outline-none transition-colors before:absolute before:content-[''] hover:bg-indigo-400 focus-visible:bg-indigo-400 active:bg-indigo-400 max-lg:hidden ${
        vertical ? 'w-px cursor-col-resize before:inset-y-0 before:-left-1 before:-right-1.5' : 'h-px cursor-row-resize before:inset-x-0 before:-inset-y-1.5'
      } ${className}`}
    />
  );
};
