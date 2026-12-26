import { useSavedState } from '../../lib/savedState';
import type { LessonExercise } from '../../types';

interface Progress {
  /** The tasks of this practice: when the admin changes them, it starts again. */
  tasks: string;
  /** Numbers of the tasks that are left; the first one is on the screen. */
  queue: number[];
  /** Numbers of the tasks the student did not know at the first try. */
  missed: number[];
  /** Grows with every step, so a task that comes again starts clean. */
  turn: number;
}

/**
 * The order of a practice. A task the student did not know goes to the end and comes again, until each has been
 * done once. The place is kept in the browser.
 */
export function useStudyPractice(lessonId: string, tasks: LessonExercise[], isLearned: boolean) {
  const text = JSON.stringify(tasks.map((x) => [x.kind, x.prompt, x.solution]));
  const fresh = (): Progress => ({ tasks: text, queue: tasks.map((_, i) => i), missed: [], turn: 0 });
  const [progress, setProgress] = useSavedState<Progress>(
    `study_${lessonId}`,
    fresh,
    // A finished practice of a learned lesson that is opened again is for training, so it starts from the beginning.
    (saved) => saved.tasks === text && (saved.queue.length > 0 || !isLearned),
  );

  return {
    index: progress.queue[0] as number | undefined,
    turn: progress.turn,
    /** The task on the screen came again, because the student did not know it. */
    isRepeat: progress.missed.includes(progress.queue[0]),
    done: tasks.length - progress.queue.length,
    firstTry: tasks.length - progress.missed.length,
    pass: () => setProgress((p) => ({ ...p, queue: p.queue.slice(1), turn: p.turn + 1 })),
    repeatLater: () => setProgress((p) => ({ ...p, queue: [...p.queue.slice(1), p.queue[0]], missed: [...new Set([...p.missed, p.queue[0]])], turn: p.turn + 1 })),
    restart: () => setProgress(fresh),
  };
}
