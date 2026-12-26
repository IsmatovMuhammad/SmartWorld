import React, { useEffect, useMemo, useState } from 'react';
import { Snail, Volume2 } from 'lucide-react';
import leoImage from '../../../assets/leo.png';
import { useLanguage } from '../../../context/LanguageContext';
import { canSpeak, playSound, speakEnglish } from './lessonAudio';
import { sentenceWords, type Exercise, type Native } from './pathLevels';

export type NativeLang = keyof Native;

/** What the student has answered so far; the player checks it. */
export type AnswerValue = string | null;

/** Where an option stands after Check. */
type Mark = 'idle' | 'selected' | 'right' | 'wrong';

export interface ExerciseProps<K extends Exercise['kind']> {
  ex: Extract<Exercise, { kind: K }>;
  lang: NativeLang;
  value: AnswerValue;
  onChange: (value: AnswerValue) => void;
  /** After Check: the answer can no longer change. */
  locked: boolean;
  /** After Check: whether the answer was right. */
  correct: boolean | null;
}

export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const OPTION_BASE =
  'relative rounded-2xl border-2 border-b-4 text-left font-bold transition-colors duration-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/50 disabled:cursor-default';

const OPTION_MARK: Record<Mark, string> = {
  idle: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
  selected: 'border-[#7DD3FC] bg-[#E0F2FE] text-[#0284C7] dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-300',
  right: 'border-[#10B981] bg-[#D1FAE5] text-[#047857] dark:border-[#10B981] dark:bg-emerald-950/60 dark:text-emerald-300',
  wrong: 'border-[#F43F5E] bg-[#FFE4E6] text-[#E11D48] dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-300',
};

const markOf = (key: string, value: AnswerValue, locked: boolean, correct: boolean | null): Mark => {
  if (key !== value) return 'idle';
  if (!locked) return 'selected';
  return correct ? 'right' : 'wrong';
};

/** Number keys 1..n pick an option, like on Duolingo. */
function useNumberKeys(keys: string[], locked: boolean, pick: (key: string) => void) {
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1;
      if (Number.isInteger(i) && i >= 0 && i < keys.length) pick(keys[i]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys, locked, pick]);
}

const KeyBadge: React.FC<{ n: number; mark: Mark }> = ({ n, mark }) => (
  <span
    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 text-xs font-extrabold ${
      mark === 'idle' ? 'border-slate-200 text-slate-400 dark:border-slate-700' : 'border-current'
    }`}
  >
    {n}
  </span>
);

/** Leo with a speech bubble, as Duolingo's characters say the sentence. */
const LeoSays: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-end gap-3">
    <img src={leoImage} alt="Leo" draggable={false} className="h-28 w-auto shrink-0 select-none sm:h-36" />
    <div className="relative mb-6 rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-lg font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <span className="absolute -left-[9px] bottom-4 h-4 w-4 rotate-45 border-b-2 border-l-2 border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" />
      {children}
    </div>
  </div>
);

const SpeakButton: React.FC<{ text: string; size?: 'sm' | 'lg'; slow?: boolean }> = ({ text, size = 'sm', slow = false }) => {
  if (!canSpeak) return null;
  const lg = size === 'lg';
  return (
    <button
      type="button"
      onClick={() => speakEnglish(text, slow)}
      aria-label={slow ? 'Slow' : 'Play'}
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl bg-[#0EA5E9] text-white shadow-[0_8px_20px_-10px_#0284C7] transition-transform active:scale-[0.98] active:shadow-none ${
        lg ? (slow ? 'h-16 w-16' : 'h-24 w-24') : 'h-9 w-9 rounded-xl shadow-[0_8px_20px_-10px_#0284C7] active:scale-[0.98]'
      }`}
    >
      {slow ? <Snail className="h-7 w-7" /> : <Volume2 className={lg ? 'h-11 w-11' : 'h-5 w-5'} />}
    </button>
  );
};

// ---------- picture: "Which one is «boy»?" ----------

export const PictureExercise: React.FC<ExerciseProps<'picture'>> = ({ ex, value, onChange, locked, correct }) => {
  const keys = useMemo(() => ex.options.map((o) => o.en), [ex]);
  const pick = React.useCallback(
    (en: string) => {
      if (locked) return;
      onChange(en);
      speakEnglish(en);
    },
    [locked, onChange],
  );
  useNumberKeys(keys, locked, pick);

  return (
    // On a phone the options are rows (picture, then word): a long word does not fit into a third of the screen.
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      {ex.options.map((o, i) => {
        const mark = markOf(o.en, value, locked, correct);
        return (
          <button key={o.en} type="button" disabled={locked} onClick={() => pick(o.en)} className={`${OPTION_BASE} ${OPTION_MARK[mark]} flex items-center gap-4 p-3 sm:flex-col sm:gap-0 sm:p-4`}>
            <span className="flex h-16 w-16 shrink-0 items-center justify-center text-5xl sm:aspect-square sm:h-auto sm:w-full sm:text-7xl">{o.emoji}</span>
            <span className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:mt-2 sm:w-full sm:flex-none">
              <span className="text-lg">{o.en}</span>
              <span className="hidden sm:block">
                <KeyBadge n={i + 1} mark={mark} />
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

// ---------- options list, shared by listen and translate ----------

const OptionList: React.FC<{
  options: { key: string; label: string }[];
  value: AnswerValue;
  onPick: (key: string) => void;
  locked: boolean;
  correct: boolean | null;
}> = ({ options, value, onPick, locked, correct }) => {
  const keys = useMemo(() => options.map((o) => o.key), [options]);
  useNumberKeys(keys, locked, onPick);
  return (
    <div className="flex flex-col gap-3">
      {options.map((o, i) => {
        const mark = markOf(o.key, value, locked, correct);
        return (
          <button key={o.key} type="button" disabled={locked} onClick={() => onPick(o.key)} className={`${OPTION_BASE} ${OPTION_MARK[mark]} flex items-center gap-3 px-4 py-3.5 text-lg`}>
            <KeyBadge n={i + 1} mark={mark} />
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
};

// ---------- listen: hear English, pick what was said ----------

export const ListenExercise: React.FC<ExerciseProps<'listen'>> = ({ ex, value, onChange, locked, correct }) => {
  const options = useMemo(() => shuffle(ex.options).map((o) => ({ key: o, label: o })), [ex]);
  const said = ex.options[0];
  // Say it once when the exercise opens.
  useEffect(() => {
    const id = window.setTimeout(() => speakEnglish(said), 350);
    return () => window.clearTimeout(id);
  }, [said]);
  const pick = React.useCallback((key: string) => !locked && onChange(key), [locked, onChange]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-end justify-center gap-4">
        {canSpeak ? (
          <>
            <SpeakButton text={said} size="lg" />
            <SpeakButton text={said} size="lg" slow />
          </>
        ) : (
          <p className="text-xl font-bold text-slate-700 dark:text-slate-200">{said}</p>
        )}
      </div>
      <OptionList options={options} value={value} onPick={pick} locked={locked} correct={correct} />
    </div>
  );
};

// ---------- translate: read English, pick the translation ----------

export const TranslateExercise: React.FC<ExerciseProps<'translate'>> = ({ ex, lang, value, onChange, locked, correct }) => {
  // Key is the option's place in the data: "0" is the right one.
  const options = useMemo(() => shuffle(ex.options.map((o, i) => ({ key: String(i), label: o[lang] }))), [ex, lang]);
  const pick = React.useCallback((key: string) => !locked && onChange(key), [locked, onChange]);

  return (
    <div className="flex flex-col gap-8">
      <LeoSays>
        <span className="flex items-center gap-3">
          <SpeakButton text={ex.en} />
          <span>{ex.en}</span>
        </span>
      </LeoSays>
      <OptionList options={options} value={value} onPick={pick} locked={locked} correct={correct} />
    </div>
  );
};

// ---------- build: tap word tiles into the English sentence ----------

const TILE =
  'rounded-xl border-2 border-b-4 px-3.5 py-2 text-base font-bold transition-transform duration-100 sm:text-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/50';
const TILE_ON = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800';

export const BuildExercise: React.FC<ExerciseProps<'build'>> = ({ ex, lang, onChange, locked }) => {
  const tiles = useMemo(() => shuffle([...sentenceWords(ex.answer), ...ex.extra]).map((word, id) => ({ id, word })), [ex]);
  const [picked, setPicked] = useState<number[]>([]);

  const update = (next: number[]) => {
    setPicked(next);
    onChange(next.length ? next.map((id) => tiles[id].word).join(' ') : null);
  };
  const add = (id: number) => {
    if (locked || picked.includes(id)) return;
    speakEnglish(tiles[id].word);
    update([...picked, id]);
  };
  const remove = (id: number) => !locked && update(picked.filter((p) => p !== id));

  return (
    <div className="flex flex-col gap-6">
      <LeoSays>{ex.native[lang]}</LeoSays>

      {/* Answer lines */}
      <div className="relative min-h-[124px]">
        <div className="pointer-events-none absolute inset-x-0 top-[60px] border-t-2 border-slate-200 dark:border-slate-700" />
        <div className="pointer-events-none absolute inset-x-0 top-[122px] border-t-2 border-slate-200 dark:border-slate-700" />
        <div className="relative flex flex-wrap content-start gap-x-2 gap-y-[14px] pt-[6px]">
          {picked.map((id) => (
            <button key={id} type="button" disabled={locked} onClick={() => remove(id)} className={`${TILE} ${TILE_ON} h-[48px]`}>
              {tiles[id].word}
            </button>
          ))}
        </div>
      </div>

      {/* Word bank */}
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        {tiles.map((tile) => {
          const used = picked.includes(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              disabled={locked || used}
              onClick={() => add(tile.id)}
              className={`${TILE} ${used ? 'border-transparent bg-slate-200 text-transparent dark:bg-slate-800' : TILE_ON}`}
            >
              {tile.word}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ---------- match: tap the word and its translation ----------

type Side = 'en' | 'native';

export const MatchExercise: React.FC<ExerciseProps<'match'>> = ({ ex, lang, onChange, locked }) => {
  const left = useMemo(() => shuffle(ex.pairs.map((p, i) => ({ id: i, label: p.en }))), [ex]);
  const right = useMemo(() => shuffle(ex.pairs.map((p, i) => ({ id: i, label: p.native[lang] }))), [ex, lang]);
  const [selected, setSelected] = useState<{ side: Side; id: number } | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [flash, setFlash] = useState<{ ids: [number, number]; ok: boolean } | null>(null);

  const tap = (side: Side, id: number) => {
    if (locked || matched.includes(id) || flash) return;
    if (side === 'en') speakEnglish(ex.pairs[id].en);
    if (!selected || selected.side === side) {
      setSelected(selected?.side === side && selected.id === id ? null : { side, id });
      return;
    }
    const ok = selected.id === id;
    setFlash({ ids: side === 'en' ? [id, selected.id] : [selected.id, id], ok });
    setSelected(null);
    if (!ok) playSound('wrong');
    window.setTimeout(() => {
      setFlash(null);
      if (ok) {
        setMatched((m) => {
          const next = [...m, id];
          if (next.length === ex.pairs.length) onChange('done');
          return next;
        });
      }
    }, ok ? 260 : 450);
  };

  const markFor = (side: Side, id: number): string => {
    if (matched.includes(id)) return 'border-slate-200 bg-slate-50 text-slate-300 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-600';
    if (flash) {
      const mine = side === 'en' ? flash.ids[0] === id : flash.ids[1] === id;
      if (mine) return flash.ok ? OPTION_MARK.right : OPTION_MARK.wrong;
    }
    if (selected?.side === side && selected.id === id) return OPTION_MARK.selected;
    return OPTION_MARK.idle;
  };

  const column = (side: Side, items: { id: number; label: string }[]) => (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          disabled={locked || matched.includes(item.id)}
          onClick={() => tap(side, item.id)}
          className={`${OPTION_BASE} ${markFor(side, item.id)} px-3 py-3.5 text-center text-base sm:text-lg`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-8">
      {column('en', left)}
      {column('native', right)}
    </div>
  );
};

/** Title line above each exercise. */
export function useExerciseTitle(ex: Exercise, lang: NativeLang): string {
  const { t } = useLanguage();
  switch (ex.kind) {
    case 'picture':
      return t('path.q.picture', { word: ex.prompt[lang] });
    case 'build':
      return t('path.q.build');
    case 'listen':
      return t('path.q.listen');
    case 'match':
      return t('path.q.match');
    case 'translate':
      return t('path.q.translate');
  }
}
