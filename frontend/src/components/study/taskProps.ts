import type { LessonExercise } from '../../types';

export type Verdict = 'right' | 'wrong' | null;

/** What every kind of task gets from the practice window. */
export interface StudyTaskProps {
  /** The task in the language the student reads. */
  task: LessonExercise;
  /** The same task as the admin wrote it: a chosen answer is checked with it. */
  original: LessonExercise;
  isRepeat: boolean;
  /** Done: the next task comes. */
  onPass: () => void;
  /** Not known yet: the task comes again at the end. */
  onRepeat: () => void;
}
