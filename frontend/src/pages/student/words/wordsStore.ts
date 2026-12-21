import { studentApi } from '../../../lib/api';
import { CATEGORIES, ENTRIES, type DictEntry } from '../leoDictionary';

/** Picture for each dictionary category. */
export const CATEGORY_EMOJI: Record<string, string> = {
  animals: '🐶',
  fruits: '🍎',
  vegetables: '🥕',
  food: '🍞',
  colours: '🎨',
  numbers: '🔢',
  family: '👨‍👩‍👧',
  people: '🧑',
  body: '🖐️',
  school: '🎒',
  home: '🏠',
  transport: '🚗',
  clothes: '👕',
  nature: '🌳',
  seasons: '🍂',
  time: '⏰',
  days: '📅',
  months: '🗓️',
  places: '🏙️',
  jobs: '👩‍⚕️',
  adjectives: '✨',
  verbs: '🏃',
  sports: '⚽',
  words: '💬',
};

export const WORDS_PER_SESSION = 10;

interface CardState {
  box: number;
  /** Day the word is due again, YYYY-MM-DD. */
  due: string;
}

export interface WordsProgress {
  cards: Record<string, CardState>;
  /** Days with practice, YYYY-MM-DD, for the streak. */
  days: string[];
}

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Where progress was kept before it moved to the server; read once and then removed. */
const legacyKey = (userId: string) => `sw.words.${userId}`;

export const EMPTY_PROGRESS: WordsProgress = { cards: {}, days: [] };

function readLegacy(userId: string): WordsProgress | null {
  try {
    const raw = localStorage.getItem(legacyKey(userId));
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<WordsProgress>;
    return { cards: p.cards && typeof p.cards === 'object' ? p.cards : {}, days: Array.isArray(p.days) ? p.days : [] };
  } catch {
    return { cards: {}, days: [] }; // broken value: nothing worth moving
  }
}

/** The student's progress from the server. Progress left in this browser from before is moved there once. */
export async function loadWords(userId: string): Promise<WordsProgress> {
  let progress: WordsProgress = await studentApi.words();
  const legacy = readLegacy(userId);
  if (legacy) {
    if (Object.keys(progress.cards).length === 0 && Object.keys(legacy.cards).length > 0) {
      progress = await studentApi.importWords(legacy); // keeps the local copy if this fails
    }
    localStorage.removeItem(legacyKey(userId));
  }
  return progress;
}

// Answers are sent one after another, so a word asked twice in a session is counted in order.
let queue: Promise<unknown> = Promise.resolve();

/** Record one answer on the server: known moves the word up a box, unknown sends it back to today. */
export function answerWord(en: string, known: boolean): Promise<WordsProgress> {
  const run = queue.then(() => studentApi.answerWord(en, known, today()));
  queue = run.catch(() => undefined);
  return run;
}

/** A word counts as learned once it was known at least once. */
export const isLearned = (p: WordsProgress, en: string) => (p.cards[en]?.box ?? 0) >= 1;

export const dueWords = (p: WordsProgress): DictEntry[] => {
  const t = today();
  return ENTRIES.filter((e) => p.cards[e.en] && p.cards[e.en].due <= t);
};

/** Days in a row with practice, counting today or, if not yet, yesterday. */
export function streak(p: WordsProgress): number {
  const set = new Set(p.days);
  const d = new Date();
  if (!set.has(today(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(today(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Words for one session. `review`: due words first, topped up with new ones.
 * A category: its due words, then words never seen, then the rest.
 */
export function pickSession(p: WordsProgress, mode: 'review' | string): DictEntry[] {
  const t = today();
  const pool = mode === 'review' ? ENTRIES : ENTRIES.filter((e) => e.cat === mode);
  const due = shuffle(pool.filter((e) => p.cards[e.en] && p.cards[e.en].due <= t));
  const fresh = shuffle(pool.filter((e) => !p.cards[e.en]));
  const rest = mode === 'review' ? [] : shuffle(pool.filter((e) => p.cards[e.en] && p.cards[e.en].due > t));
  return [...due, ...fresh, ...rest].slice(0, WORDS_PER_SESSION);
}

export { CATEGORIES, ENTRIES };
export type { DictEntry };
