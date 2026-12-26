import type { LessonExercise } from '../types';

/** How many answers a test question has. */
export const CHOICE_COUNT = 4;
export const CHOICE_LETTERS = ['A', 'B', 'C', 'D'];

/** Tasks that are run: they need a code editor. */
export const isRunnable = (task: Pick<LessonExercise, 'kind'>) => task.kind === 'sql' || task.kind === 'code';

export const choicesOf = (task: LessonExercise) => task.setup.split('\n').filter((line) => line.trim());

/** "Paris." and " paris " are the same typed answer. */
const normalizeAnswer = (v: string) =>
  v
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .replace(/[.;!]+$/, '');

/** A typed answer must be one of the accepted ones, one per line in the solution. */
export const isTypedRight = (task: LessonExercise, answer: string) =>
  task.solution.split('\n').map(normalizeAnswer).filter(Boolean).includes(normalizeAnswer(answer));

/**
 * In a test case matters: "Co" and "CO" are different answers. A chosen answer is compared with the original task,
 * because a translation changes only the words on the screen.
 */
export const isRight = (task: LessonExercise, answer: string, original: LessonExercise = task) =>
  task.kind === 'choice' ? answer === original.solution : isTypedRight(task, answer);

/** A chosen answer in the language of the translated task; a typed one stays as the student wrote it. */
export const shownAnswer = (task: LessonExercise, original: LessonExercise, answer: string) =>
  task.kind === 'choice' ? (choicesOf(task)[choicesOf(original).indexOf(answer)] ?? answer) : answer;
