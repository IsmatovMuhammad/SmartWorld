import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';

export interface MenuItem {
  label: string;
  /** Shown on the right: "Ctrl+Enter". */
  keys?: string;
  /** A switch: true shows a tick. */
  checked?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface Menu {
  title: string;
  items: MenuItem[];
}

/** The menu row of an editor (File, Edit, View …). While one menu is open, moving the mouse over another opens that one. */
export const MenuBar: React.FC<{ menus: Menu[] }> = ({ menus }) => {
  const [open, setOpen] = useState<number | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open === null) return;
    bar.current?.querySelector<HTMLButtonElement>('[role^=menuitem]:not(:disabled)')?.focus();
    const onPress = (e: PointerEvent) => !bar.current?.contains(e.target as Node) && setOpen(null);
    window.addEventListener('pointerdown', onPress);
    return () => window.removeEventListener('pointerdown', onPress);
  }, [open]);

  const titleButton = (i: number) => bar.current?.querySelectorAll<HTMLButtonElement>('[data-menu]')[i];

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (open === null) return;
    const items = [...(bar.current?.querySelectorAll<HTMLButtonElement>('[role^=menuitem]:not(:disabled)') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const actions: Record<string, () => void> = {
      Escape: () => {
        titleButton(open)?.focus();
        setOpen(null);
      },
      ArrowRight: () => setOpen((open + 1) % menus.length),
      ArrowLeft: () => setOpen((open + menus.length - 1) % menus.length),
      ArrowDown: () => items[(at + 1) % items.length]?.focus(),
      ArrowUp: () => items[(at - 1 + items.length) % items.length]?.focus(),
    };
    const action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    // Escape must close only the menu, not the whole practice window.
    e.stopPropagation();
    action();
  };

  return (
    <div ref={bar} role="menubar" onKeyDown={onKeyDown} className="flex items-center">
      {menus.map((menu, i) => (
        <div key={menu.title} className="relative">
          <button
            type="button"
            data-menu
            aria-haspopup="menu"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
            onMouseEnter={() => open !== null && setOpen(i)}
            className={`rounded-md px-2.5 py-1.5 text-[13px] transition ${open === i ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
          >
            {menu.title}
          </button>
          {open === i && (
            <div role="menu" aria-label={menu.title} className="absolute left-0 top-full z-50 mt-1 min-w-60 rounded-lg border border-white/15 bg-[#161D3A] p-1 shadow-2xl shadow-black/60">
              {menu.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                  aria-checked={item.checked}
                  disabled={item.disabled}
                  onClick={() => {
                    setOpen(null);
                    item.onSelect();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-slate-100 outline-none hover:bg-indigo-500 focus-visible:bg-indigo-500 disabled:text-slate-500 disabled:hover:bg-transparent"
                >
                  <Check className={`h-3.5 w-3.5 shrink-0 ${item.checked ? '' : 'invisible'}`} strokeWidth={3} />
                  <span className="flex-1 whitespace-nowrap">{item.label}</span>
                  {item.keys && <span className="pl-6 text-[11px] opacity-60">{item.keys}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
