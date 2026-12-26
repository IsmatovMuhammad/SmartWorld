import React, { useRef } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { GripVertical } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { cn } from '../../lib/format';

interface SortableTaskRowProps {
  /** Stays with the task wherever it is moved. */
  id: number;
  index: number;
  count: number;
  /** false: the list must stay as it is for now (it is being written, checked or saved). */
  canMove: boolean;
  /** The task is shown in full: only its number is grabbed, so the text in its fields can be selected. */
  open: boolean;
  onMove: (from: number, to: number) => void;
  /** Draws the row; `handle` (the number) goes to its start. */
  children: (handle: React.ReactNode) => React.ReactNode;
}

/** One task of a lesson that an admin grabs and drags to another place. Must be inside a Reorder.Group. */
export const SortableTaskRow: React.FC<SortableTaskRowProps> = ({ id, index, count, canMove, open, onMove, children }) => {
  const { t } = useLanguage();
  const controls = useDragControls();
  const wasDragged = useRef(false);

  const grab = (e: React.PointerEvent) => {
    if (canMove) controls.start(e);
  };

  const moveWithKeys = (e: React.KeyboardEvent) => {
    const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : -1;
    if (!canMove || to < 0 || to >= count) return;
    e.preventDefault(); // The page would scroll.
    onMove(index, to);
  };

  const handle = (
    <button
      type="button"
      disabled={!canMove}
      onPointerDown={(e) => {
        e.stopPropagation(); // The row would start the same drag again.
        grab(e);
      }}
      onKeyDown={moveWithKeys}
      aria-label={`${index + 1}: ${t('common.moveUp')} ↑, ${t('common.moveDown')} ↓`}
      className={cn(
        // touch-none: a finger on the number moves the task and does not scroll the page.
        'flex h-7 shrink-0 touch-none items-center justify-center rounded-md bg-slate-900 text-[11px] font-extrabold text-white dark:bg-white/10',
        canMove ? 'cursor-grab gap-0.5 pr-2 pl-1 active:cursor-grabbing' : 'w-7',
      )}
    >
      {canMove && <GripVertical aria-hidden="true" className="h-3.5 w-3.5 opacity-60" />}
      {index + 1}
    </button>
  );

  return (
    <Reorder.Item
      as="div"
      value={id}
      layout="position"
      dragListener={false}
      dragControls={controls}
      onPointerDownCapture={() => {
        wasDragged.current = false;
      }}
      // With a mouse the whole closed row is grabbed; with a finger only the number, or the page could not be scrolled.
      onPointerDown={(e) => {
        if (!open && e.pointerType === 'mouse' && e.button === 0) grab(e);
      }}
      onDragStart={() => {
        wasDragged.current = true;
      }}
      // Letting go of a dragged task is also a click for the browser: it must not open or delete the task.
      onClickCapture={(e) => {
        if (!wasDragged.current) return;
        wasDragged.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      whileDrag={{ scale: 1.02, boxShadow: '0 12px 28px rgba(79, 70, 229, 0.35)' }}
      className={cn(
        'relative space-y-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-[#2C3866] dark:bg-[#121A3A]',
        canMove && !open && 'cursor-grab select-none active:cursor-grabbing [&_button]:cursor-[inherit]',
      )}
    >
      {children(handle)}
    </Reorder.Item>
  );
};
