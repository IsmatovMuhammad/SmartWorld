import type { PathExercise, PathNative } from '../../../types';

/** Lesson data now comes from the backend (/student/path); these names keep the lesson components short. */
export type Native = PathNative;
export type Exercise = PathExercise;

/** Words of an English sentence without punctuation: "Hello, I am Ali." → ["Hello", "I", "am", "Ali"]. */
export const sentenceWords = (s: string) => s.replace(/[.,!?]/g, '').split(/\s+/).filter(Boolean);

/** Compare answers ignoring case and punctuation. */
export const sameAnswer = (a: string, b: string) => sentenceWords(a).join(' ').toLowerCase() === sentenceWords(b).join(' ').toLowerCase();
