import type { LessonExercise } from '../types';

/** Languages words can be read aloud in; the same list as on the server (CourseLessonExercise.SpokenLanguages). */
export const SPOKEN_LANGUAGES = [
  { id: 'en', name: 'English' },
  { id: 'ru', name: 'Русский' },
  { id: 'de', name: 'Deutsch' },
  { id: 'fr', name: 'Français' },
  { id: 'es', name: 'Español' },
  { id: 'it', name: 'Italiano' },
  { id: 'tr', name: 'Türkçe' },
  { id: 'ar', name: 'العربية' },
  { id: 'fa', name: 'فارسی' },
  { id: 'zh', name: '中文' },
  { id: 'ko', name: '한국어' },
  { id: 'tg', name: 'Тоҷикӣ' },
];

/** Tasks that are read aloud: cards and sentences. */
export const isSpokenTask = (task: Pick<LessonExercise, 'kind'>) => task.kind === 'word' || task.kind === 'sentence';

/** The solution without other accepted answers: the sentence itself. */
export const modelAnswer = (task: LessonExercise) => task.solution.trim().split('\n')[0];

/** "I am a student." → I, am, a, student. */
const wordsOf = (sentence: string) =>
  sentence
    .split(/\s+/)
    .map((w) => w.replace(/^[.,!?;:…؟،。！？]+|[.,!?;:…؟،。！？]+$/g, ''))
    .filter(Boolean);

/** The words to build the sentence from, mixed, with the extra ones that do not belong there. */
export function sentenceTiles(task: LessonExercise): string[] {
  const right = wordsOf(modelAnswer(task));
  const tiles = [...right, ...task.setup.split('\n').map((w) => w.trim()).filter(Boolean)];
  const mixed = tiles
    .map((word) => ({ word, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map((x) => x.word);
  // A short sentence may come out already in order.
  return mixed.join(' ') === tiles.join(' ') ? [...mixed].reverse() : mixed;
}

export const isSentenceRight = (task: LessonExercise, words: string[]) => {
  const built = words.join(' ').toLowerCase();
  return task.solution.split('\n').some((line) => line.trim() !== '' && wordsOf(line).join(' ').toLowerCase() === built);
};
