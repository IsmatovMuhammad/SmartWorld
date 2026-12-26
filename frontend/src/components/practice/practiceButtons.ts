const BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base font-bold transition focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none cursor-pointer border-b-4 active:translate-y-0.5 active:border-b-2 disabled:pointer-events-none disabled:opacity-40';

/** The big buttons of a practice. */
export const PRIMARY = `${BUTTON} border-indigo-800 bg-indigo-600 text-white hover:bg-indigo-500`;
export const SUCCESS = `${BUTTON} border-emerald-900 bg-emerald-700 text-white hover:bg-emerald-600`;
export const DANGER = `${BUTTON} border-rose-900 bg-rose-700 text-white hover:bg-rose-600`;
export const PLAIN = `${BUTTON} border-2 border-slate-300 text-slate-800 hover:bg-white dark:border-[#2C3866] dark:text-white dark:hover:bg-white/5`;
