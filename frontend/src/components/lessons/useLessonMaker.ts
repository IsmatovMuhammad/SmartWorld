import { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi, aiApi } from '../../lib/api';
import { parseWishes } from '../../lib/aiWishes';
import { extractApiError } from '../../lib/axios';
import { categoryOf } from '../../lib/courseCategories';
import { writePractice } from '../../lib/practiceWriter';
import type { AiLessonDraft, ContentLanguage, CourseSection, LessonCourseDetail } from '../../types';

/** What the admin asks for. */
export interface LessonOrder {
  /** The lecture the lessons are made from; null: from the typed topic. */
  lectureId: string | null;
  topic: string;
  lessons: number;
  tasks: number;
  language: ContentLanguage;
  wishes: string;
}

export type DraftRow = AiLessonDraft & { selected: boolean };

/** order: the form. writing: the AI writes the lessons. check: the admin reads them. saving: they are added and get their tasks. */
export type MakerStep = 'order' | 'writing' | 'check' | 'saving' | 'done';

export interface MadeLesson {
  title: string;
  tasks: number;
}

/** Makes lessons with the AI: writes the texts, waits for the admin to check them, then saves them with practice tasks. */
export function useLessonMaker(course: LessonCourseDetail, section: CourseSection, onChanged: (course: LessonCourseDetail) => void) {
  const { t } = useLanguage();
  const [step, setStep] = useState<MakerStep>('order');
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [made, setMade] = useState<MadeLesson[]>([]);
  /** What is being done right now, in words. */
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const working = step === 'writing' || step === 'saving';

  useEffect(() => {
    if (!working) return;
    const started = Date.now();
    setSeconds(0);
    const id = window.setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [working]);

  const write = async (order: LessonOrder) => {
    setError('');
    setStatus(t('lessonMaker.writing'));
    setStep('writing');
    try {
      const result = await aiApi.generateLessons({
        sourceLessonId: order.lectureId ?? undefined,
        sourceText: order.lectureId ? undefined : order.topic.trim(),
        category: categoryOf(course),
        instruction: order.wishes.trim() || undefined,
        count: order.lessons,
        language: order.language,
      });
      setDrafts(result.map((d) => ({ ...d, selected: true })));
      setStep('check');
    } catch (err) {
      setError(extractApiError(err));
      setStep('order');
    }
  };

  /** Writes the tasks of one saved lesson and keeps those that work; returns how many. */
  const addTasks = async (lessonId: string, title: string, order: LessonOrder) => {
    const { tasks, checks } = await writePractice(
      {
        lessonId,
        count: order.tasks,
        kind: 'auto',
        environment: 'editor',
        difficulty: parseWishes(order.wishes).level ?? undefined,
        instruction: order.wishes.trim() || undefined,
        deep: true,
        language: order.language,
      },
      (n) => t('practice.rows', { n }),
      (e) => {
        if (e.type === 'writing') setStatus(t('lessonMaker.writingTask', { n: e.from, total: e.total, title }));
        else if (e.type === 'error') setError(e.text);
      },
    );
    const right = tasks.filter((_, i) => checks[i].ok);
    if (right.length) onChanged(await adminApi.setLessonExercises(lessonId, right));
    return right.length;
  };

  /** Every lesson is saved before its tasks are written, so closing the page midway keeps what is done. */
  const save = async (order: LessonOrder) => {
    const chosen = drafts.filter((d) => d.selected && d.title.trim());
    if (!chosen.length) return;
    setError('');
    setMade([]);
    setStep('saving');
    let known = new Set(section.lessons.map((l) => l.id));
    let left = chosen;
    try {
      const saved: { id: string; title: string }[] = [];
      for (const draft of chosen) {
        const title = draft.title.trim();
        setStatus(t('lessonMaker.savingLesson', { title }));
        const updated = await adminApi.addCourseLesson(section.id, { title, content: draft.content.trim() });
        onChanged(updated);
        const lessons = updated.sections.find((s) => s.id === section.id)?.lessons ?? [];
        const lesson = lessons.find((l) => !known.has(l.id));
        known = new Set(lessons.map((l) => l.id));
        left = left.filter((d) => d !== draft);
        if (lesson) saved.push({ id: lesson.id, title });
      }
      setMade(saved.map(({ title }) => ({ title, tasks: 0 })));
      for (const [i, lesson] of saved.entries()) {
        if (order.tasks === 0) break;
        const tasks = await addTasks(lesson.id, lesson.title, order);
        setMade((all) => all.map((m, k) => (k === i ? { ...m, tasks } : m)));
      }
      setDrafts([]);
      setStep('done');
    } catch (err) {
      setError(extractApiError(err));
      // Lessons that were not saved stay on the screen; the saved ones must not be added twice.
      setDrafts(left);
      setStep(left.length ? 'check' : 'done');
    }
  };

  const change = (index: number, part: Partial<DraftRow>) => setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...part } : d)));

  const restart = () => {
    setDrafts([]);
    setMade([]);
    setError('');
    setStep('order');
  };

  return { step, drafts, made, status, error, seconds, write, save, change, restart };
}
