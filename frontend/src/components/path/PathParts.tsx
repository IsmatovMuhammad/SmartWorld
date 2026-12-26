import React from 'react';
import { Check, ChevronDown, Lock } from 'lucide-react';

/**
 * Shared look of every lesson road (the English course and the courses admins add):
 * a vertical route with hexagon badges on it and a card beside each, left and right in turn.
 * Admins edit on the "list" road: smaller badges on the left edge and wide cards, so an editor fits inside.
 */

export type PathNodeState = 'done' | 'current' | 'open' | 'locked';

export const PATH_GOLD = '#FBBF24';
const GOLD_EDGE = '#C2860A';

function channels(hex: string): [number, number, number] | null {
  const raw = hex.replace('#', '');
  const n = parseInt(raw, 16);
  if (Number.isNaN(n) || raw.length !== 6) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mixes a colour towards white (amount > 0) or black (amount < 0). */
export function tint(hex: string, amount: number): string {
  const c = channels(hex);
  if (!c) return hex;
  const target = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  const [r, g, b] = c.map((v) => Math.round(v + (target - v) * t));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function withAlpha(hex: string, alpha: number): string {
  const c = channels(hex);
  return c ? `rgba(${c[0]},${c[1]},${c[2]},${alpha})` : hex;
}

const HEX = 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)';
const ROW_GAP = 36;
const NODE_CENTER = 46;
const LIST_ROW_GAP = 16;
const LIST_NODE_CENTER = 35;

/** A hexagon badge with a raised edge. Done is gold with a check, locked is quiet with a lock. */
export const HexNode: React.FC<{
  state: PathNodeState | 'add';
  color: string;
  onClick?: () => void;
  label: string;
  expanded?: boolean;
  children?: React.ReactNode;
  badge?: React.ReactNode;
  compact?: boolean;
}> = ({ state, color, onClick, label, expanded, children, badge, compact }) => {
  const done = state === 'done';
  const locked = state === 'locked';
  const add = state === 'add';
  const base = done ? PATH_GOLD : color;
  const edge = done ? GOLD_EDGE : tint(color, -0.35);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      className={`group relative shrink-0 outline-none ${compact ? 'h-[70px] w-[64px]' : 'h-[92px] w-[84px]'}`}
      style={state === 'current' ? { filter: `drop-shadow(0 0 16px ${withAlpha(color, 0.55)})` } : undefined}
    >
      {state === 'current' && (
        <span
          className="pointer-events-none absolute -inset-2.5 animate-pulse opacity-40"
          style={{ clipPath: HEX, backgroundColor: color }}
        />
      )}
      {/* Raised edge */}
      <span
        className={`absolute inset-x-0 bottom-0 top-[7px] ${locked || add ? 'bg-slate-300 dark:bg-[#141C3A]' : ''}`}
        style={{ clipPath: HEX, ...(locked || add ? {} : { backgroundColor: edge }) }}
      />
      {/* Face */}
      <span
        className={`absolute inset-x-0 bottom-[7px] top-0 flex items-center justify-center transition-transform duration-100 group-hover:-translate-y-[2px] group-active:scale-[0.98] ${
          locked ? 'bg-slate-200 text-slate-400 dark:bg-[#1F2A4E] dark:text-[#55669A]' : add ? 'bg-slate-100 text-slate-400 dark:bg-[#17203F] dark:text-slate-400' : 'text-white'
        }`}
        style={{
          clipPath: HEX,
          ...(locked || add ? {} : { background: `linear-gradient(165deg, ${tint(base, 0.35)} 0%, ${base} 48%, ${tint(base, -0.12)} 100%)` }),
        }}
      >
        {/* Inner ring */}
        <span
          className={`pointer-events-none absolute inset-[7px] ${locked || add ? 'bg-black/[0.03] dark:bg-white/[0.03]' : 'bg-white/15'}`}
          style={{ clipPath: HEX }}
        />
        <span className={`relative leading-none ${compact ? 'text-[24px]' : 'text-[32px]'} drop-shadow-[0_2px_0_rgba(0,0,0,0.18)]`}>
          {done ? <Check className={compact ? 'h-7 w-7' : 'h-10 w-10'} strokeWidth={4} /> : locked ? <Lock className={compact ? 'h-6 w-6' : 'h-8 w-8'} strokeWidth={2.75} /> : children}
        </span>
      </span>
      {badge}
    </button>
  );
};

/**
 * The card beside a badge: a small caption ("Уровень 2"), the title, a line of details and a status chip.
 * Tapping it opens the actions below (start, read, edit).
 */
export const PathCard: React.FC<{
  state: PathNodeState | 'add';
  color: string;
  caption: string;
  title: string;
  meta?: React.ReactNode;
  status?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
  /** Takes the whole width of its column (the list road). */
  wide?: boolean;
}> = ({ state, color, caption, title, meta, status, open, onToggle, children, wide }) => {
  const current = state === 'current';
  const locked = state === 'locked';
  const accent = state === 'done' ? PATH_GOLD : locked || state === 'add' ? null : color;
  return (
    <div
      className={`relative w-full ${wide ? '' : 'max-w-[340px]'} overflow-hidden rounded-2xl border bg-white shadow-xs transition dark:bg-[#111A36] ${
        current ? '' : 'border-slate-200/90 dark:border-[#232D52]'
      } ${state === 'add' ? 'border-dashed' : ''} ${open ? 'shadow-lg' : 'hover:-translate-y-0.5 hover:shadow-md'}`}
      style={current ? { borderColor: withAlpha(color, 0.6), boxShadow: `0 10px 30px -12px ${withAlpha(color, 0.55)}` } : undefined}
    >
      {accent && <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: accent }} />}
      {current && (
        <span
          className="pointer-events-none absolute inset-0"
          style={{ background: `linear-gradient(120deg, ${withAlpha(color, 0.14)}, transparent 60%)` }}
        />
      )}
      <button type="button" onClick={onToggle} aria-expanded={open} className="relative flex w-full items-center gap-3 py-3 pl-5 pr-3 text-left">
        <div className="min-w-0 flex-1">
          <p className={`text-[11px] font-black uppercase tracking-[0.12em] ${locked ? 'text-slate-400 dark:text-slate-500' : ''}`} style={locked || !accent ? undefined : { color: tint(accent, -0.1) }}>
            {caption}
          </p>
          <p className={`mt-0.5 text-[15px] max-sm:line-clamp-2 sm:truncate font-extrabold leading-tight ${locked ? 'text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-white'}`}>
            {title}
          </p>
          {meta && <div className="mt-1 truncate text-xs font-bold text-slate-500 dark:text-slate-400">{meta}</div>}
        </div>
        {status}
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={3} />
      </button>
      {open && children && <div className={`relative border-t border-slate-100 dark:border-[#1E2848] ${wide ? 'p-3 pl-4 sm:px-4 sm:pl-5' : 'px-4 py-3.5'}`}>{children}</div>}
    </div>
  );
};

/** A small chip on the right of a card: "Пройдено", "Сейчас", "Закрыто". */
export const PathStatus: React.FC<{ state: PathNodeState; color: string; children: React.ReactNode }> = ({ state, color, children }) => {
  const style =
    state === 'done'
      ? { backgroundColor: withAlpha(PATH_GOLD, 0.18), color: '#B07D00' }
      : state === 'current'
        ? { backgroundColor: color, color: '#fff' }
        : undefined;
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${
        state === 'locked' || state === 'open' ? 'bg-slate-100 text-slate-500 dark:bg-[#1A2344] dark:text-slate-400' : ''
      } ${state === 'done' ? 'dark:!text-[#FFD54A]' : ''}`}
      style={style}
    >
      {children}
    </span>
  );
};

/** The main action inside an opened card, in the road's colour. */
export const PathAction: React.FC<{ color: string; onClick: () => void; children: React.ReactNode }> = ({ color, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full rounded-xl py-2.5 text-sm font-black uppercase tracking-wide text-white transition-[transform,box-shadow] active:scale-[0.98] active:shadow-none"
    style={{ background: `linear-gradient(180deg, ${tint(color, 0.12)}, ${color})`, boxShadow: `0 10px 24px -12px ${tint(color, -0.35)}` }}
  >
    {children}
  </button>
);

/**
 * One stop on the road: the badge on the centre line, its card on one side (alternating),
 * and an optional picture (Leo) on the other. The line below is coloured once this stop is done.
 */
export const PathRow: React.FC<{
  index: number;
  color: string;
  walked: boolean;
  last: boolean;
  raised?: boolean;
  node: React.ReactNode;
  card: React.ReactNode;
  aside?: React.ReactNode;
  /** Every badge on the left edge and the card over the rest of the width. */
  list?: boolean;
}> = ({ index, color, walked, last, raised, node, card, aside, list }) => {
  const right = index % 2 === 0;
  if (list)
    return (
      // On a phone an opened card goes under its badge and takes the full width.
      <div
        className={`relative grid grid-cols-[64px_minmax(0,1fr)] items-start gap-x-3 sm:gap-x-5 ${raised ? 'max-sm:grid-rows-[70px_auto] max-sm:gap-y-3' : ''}`}
      >
        <div className={`relative col-start-1 row-start-1 self-stretch ${raised ? 'max-sm:row-end-3' : ''}`}>
          {!last && (
            <span
              className={`absolute left-1/2 w-[5px] -translate-x-1/2 rounded-full ${walked ? '' : 'bg-slate-200 dark:bg-[#1C2648]'}`}
              style={{
                top: LIST_NODE_CENTER,
                bottom: -(LIST_ROW_GAP + LIST_NODE_CENTER),
                ...(walked ? { background: `linear-gradient(180deg, ${PATH_GOLD}, ${color})` } : {}),
              }}
            />
          )}
          <div className="relative">{node}</div>
        </div>
        <div className={`relative flex min-h-[70px] min-w-0 items-center ${raised ? 'max-sm:col-span-2 max-sm:col-start-1 max-sm:row-start-2 sm:col-start-2 sm:row-start-1' : 'col-start-2 row-start-1'}`}>
          {card}
        </div>
      </div>
    );
  return (
    <div className="relative grid grid-cols-[84px_minmax(0,1fr)] items-start gap-x-4 sm:grid-cols-[1fr_84px_1fr] sm:gap-x-6" style={{ zIndex: raised ? 20 : 1 }}>
      <div className="relative col-start-1 row-start-1 flex justify-center self-stretch sm:col-start-2">
        {!last && (
          <span
            className={`absolute left-1/2 w-[6px] -translate-x-1/2 rounded-full ${walked ? '' : 'bg-slate-200 dark:bg-[#1C2648]'}`}
            style={{
              top: NODE_CENTER,
              bottom: -(ROW_GAP + NODE_CENTER),
              ...(walked ? { background: `linear-gradient(180deg, ${PATH_GOLD}, ${color})` } : {}),
            }}
          />
        )}
        <div className="relative">{node}</div>
      </div>
      <div className={`col-start-2 row-start-1 flex min-h-[92px] items-center ${right ? 'sm:col-start-3 sm:justify-start' : 'sm:col-start-1 sm:justify-end'}`}>
        {card}
      </div>
      {aside && (
        <div className={`row-start-1 hidden min-h-[92px] items-center sm:flex ${right ? 'sm:col-start-1 sm:justify-end' : 'sm:col-start-3 sm:justify-start'}`}>
          {aside}
        </div>
      )}
    </div>
  );
};

/** The column of rows, spaced so the line runs from one badge to the next. */
export const PathRoad: React.FC<{ children: React.ReactNode; list?: boolean }> = ({ children, list }) => (
  <div className={`relative flex flex-col ${list ? 'pb-4 pt-2' : 'pb-10 pt-6'}`} style={{ rowGap: list ? LIST_ROW_GAP : ROW_GAP, fontFamily: "'Nunito', sans-serif" }}>
    {children}
  </div>
);
