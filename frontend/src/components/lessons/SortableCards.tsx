import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/format';
import { moveItem } from '../../lib/reorder';

/** Buttons on a card for moving it without a mouse. undefined: there is nowhere to go in that direction. */
export interface CardMoves {
  onMoveBack?: () => void;
  onMoveForward?: () => void;
}

interface SortableCardsProps<T> {
  items: T[];
  /** Left out: the cards cannot be moved (students). */
  onReorder?: (items: T[]) => void;
  /** While the last change is being saved. */
  disabled?: boolean;
  children: (item: T, index: number, moves: CardMoves) => React.ReactNode;
}

/** Cards of a grid that an admin drags with the mouse: the card takes the place of the one it is dropped on. */
export function SortableCards<T extends { id: string }>({ items, onReorder, disabled, children }: SortableCardsProps<T>) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const canMove = onReorder !== undefined && !disabled && items.length > 1;

  const move = (from: number, to: number) => onReorder?.(moveItem(items, from, to));
  const stop = () => {
    setDragged(null);
    setTarget(null);
  };

  const allowDrop = (e: React.DragEvent, id: string) => {
    if (!dragged) return; // Something else, such as a file from the computer.
    e.preventDefault(); // Without this the browser forbids dropping here.
    e.dataTransfer.dropEffect = 'move';
    if (target !== id) setTarget(id);
  };

  return items.map((item, i) => (
    <motion.div key={item.id} layout="position" transition={{ duration: 0.25 }}>
      <div
        draggable={canMove}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', item.id); // Firefox does not start a drag without data.
          setDragged(item.id);
        }}
        // Both events: with a very quick movement only the first one comes before the mouse is released.
        onDragEnter={(e) => allowDrop(e, item.id)}
        onDragOver={(e) => allowDrop(e, item.id)}
        onDrop={(e) => {
          if (!dragged) return;
          e.preventDefault();
          const from = items.findIndex((x) => x.id === dragged);
          if (from !== -1 && from !== i) move(from, i);
          stop();
        }}
        onDragEnd={stop}
        className={cn(
          'h-full rounded-3xl transition-opacity',
          // While dragging, a card also takes what is dropped in the gap next to it.
          dragged && 'relative before:absolute before:-inset-4',
          canMove && 'cursor-grab active:cursor-grabbing',
          dragged === item.id && 'opacity-40',
          dragged && dragged !== item.id && target === item.id && 'ring-4 ring-indigo-500 ring-offset-4 ring-offset-white dark:ring-[#8B7DFF] dark:ring-offset-[#0B1024]',
        )}
      >
        {children(item, i, {
          onMoveBack: canMove && i > 0 ? () => move(i, i - 1) : undefined,
          onMoveForward: canMove && i < items.length - 1 ? () => move(i, i + 1) : undefined,
        })}
      </div>
    </motion.div>
  ));
}
