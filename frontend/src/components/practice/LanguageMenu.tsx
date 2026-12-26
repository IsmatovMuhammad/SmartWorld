import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Languages, Loader2 } from 'lucide-react';
import type { ContentLanguage } from '../../types';

/** Every language by its own name, so a student finds theirs in any interface language. */
const OPTIONS: { id: ContentLanguage; code: string; name: string }[] = [
  { id: 'tg', code: 'TJ', name: 'Тоҷикӣ' },
  { id: 'ru', code: 'RU', name: 'Русский' },
  { id: 'en', code: 'EN', name: 'English' },
];

/** A small button with the chosen language that opens a list. The arrow keys, Enter and Escape work too. */
export const LanguageMenu: React.FC<{
  value: ContentLanguage;
  loading: boolean;
  label: string;
  onChange: (language: ContentLanguage) => void;
}> = ({ value, loading, label, onChange }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const chosen = OPTIONS.find((o) => o.id === value) ?? OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus();
    const onPress = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', onPress);
    return () => window.removeEventListener('pointerdown', onPress);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Tab') return setOpen(false);
    if (!['Escape', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    // Escape must close only the list, not the whole practice window.
    e.stopPropagation();
    if (e.key === 'Escape') return close();
    const items = [...(box.current?.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]') ?? [])];
    const step = e.key === 'ArrowDown' ? 1 : -1;
    items[(items.indexOf(document.activeElement as HTMLButtonElement) + step + items.length) % items.length]?.focus();
  };

  return (
    <div ref={box} onKeyDown={onKeyDown} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${chosen.name}`}
        title={label}
        onClick={() => setOpen(!open)}
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold text-slate-100 outline-none transition focus-visible:border-indigo-400 ${
          open ? 'border-indigo-400/70 bg-indigo-500/15' : 'border-white/10 bg-[#0F172B] hover:border-white/25'
        }`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-indigo-300" /> : <Languages className="h-4 w-4 text-indigo-300" />}
        {chosen.code}
        <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" aria-label={label} className="absolute right-0 top-full z-50 mt-2 w-48 rounded-2xl border border-white/10 bg-[#141C38] p-1.5 shadow-2xl shadow-black/60">
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitemradio"
              aria-checked={o.id === value}
              onClick={() => {
                close();
                if (o.id !== value) onChange(o.id);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold outline-none transition hover:bg-white/10 focus-visible:bg-white/10 ${o.id === value ? 'text-white' : 'text-slate-300'}`}
            >
              <span className={`w-6 text-left text-xs font-extrabold ${o.id === value ? 'text-indigo-300' : 'text-slate-500'}`}>{o.code}</span>
              <span className="flex-1 text-left">{o.name}</span>
              {o.id === value && <Check className="h-4 w-4 text-indigo-300" strokeWidth={3} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
