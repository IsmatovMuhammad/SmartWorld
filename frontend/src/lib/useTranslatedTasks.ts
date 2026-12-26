import { useEffect, useState } from 'react';
import type { ContentLanguage, LessonExercise, TaskTranslation } from '../types';
import { tutorApi } from './api';
import { extractApiError } from './axios';
import { useSavedState } from './savedState';

/** A test shows its translated answers; a typed answer is right in both languages. The code and its result never change. */
function inLanguage(task: LessonExercise, text: TaskTranslation): LessonExercise {
  const shown = { ...task, prompt: text.prompt, hint: text.hint };
  if (!text.answers) return shown;
  if (task.kind === 'choice') return { ...shown, setup: text.answers };
  return task.kind === 'text' ? { ...shown, solution: `${text.answers}\n${task.solution}` } : shown;
}

/** The language the tasks were written in, told by their letters. */
function writtenIn(tasks: LessonExercise[]): ContentLanguage {
  const text = tasks.map((x) => `${x.prompt} ${x.hint}`).join(' ');
  if (/[ғӣқӯҳҷ]/i.test(text)) return 'tg';
  return /[а-яё]/i.test(text) ? 'ru' : 'en';
}

/**
 * A lesson's tasks in the language the student chose. The code and the expected
 * result stay. The choice is remembered for all lessons. Until a translation comes the original is shown.
 */
export function useTranslatedTasks(lessonId: string, tasks: LessonExercise[], enabled = true) {
  const [choice, setChoice] = useSavedState<ContentLanguage | null>('task_language', () => null);
  const [loaded, setLoaded] = useState<Partial<Record<ContentLanguage, LessonExercise[]>>>({});
  const [error, setError] = useState('');
  /** Grows when the student presses the language again after an error. */
  const [attempt, setAttempt] = useState(0);

  const original = writtenIn(tasks);
  const language = (enabled ? choice : null) ?? original;
  const needed = language !== original && !loaded[language];

  useEffect(() => {
    if (!needed) return;
    let alive = true;
    setError('');
    tutorApi
      .translateTasks(lessonId, language)
      .then((texts) => {
        if (!alive) return;
        const byId = new Map(texts.map((x) => [x.exerciseId, x]));
        const translated = tasks.map((task) => {
          const text = task.id ? byId.get(task.id) : undefined;
          return text ? inLanguage(task, text) : task;
        });
        setLoaded((old) => ({ ...old, [language]: translated }));
      })
      .catch((err) => alive && setError(extractApiError(err)));
    return () => {
      alive = false;
    };
  }, [needed, lessonId, language, tasks, attempt]);

  return {
    tasks: loaded[language] ?? tasks,
    language,
    loading: needed && !error,
    error: needed ? error : '',
    choose: (next: ContentLanguage) => {
      setError('');
      setChoice(() => next);
      setAttempt((n) => n + 1);
    },
  };
}
