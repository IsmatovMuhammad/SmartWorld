import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi, aiApi } from '../../lib/api';
import type { AiCommand } from '../../lib/aiCommands';
import { apiErrorCode, extractApiError } from '../../lib/axios';
import type { WishLevel } from '../../lib/aiWishes';
import { MAX_LESSON_TITLE, titleFromFile } from '../../lib/lectureFiles';
import { writePractice } from '../../lib/practiceWriter';
import type { AiLanguage, AiLessonDraft, ContentLanguage, CourseLesson, CourseSection, LessonCourseDetail, LessonExercise } from '../../types';
import { isLectureSection, sectionFor } from './CourseSections';
import { runExample } from './LessonExampleView';
import type { ExampleLanguage } from './LessonExamplePanel';

export type BatchStep = 'lecture' | AiCommand;

/** A new file, or a lecture that is already in the course. */
export type LectureSource = File | CourseLesson;

/** One lecture and everything made from it. A null means "not made yet", so a second run continues where the first stopped. */
export interface BatchRow {
  id: string;
  /** Null for a lecture that is already in the course. */
  file: File | null;
  /** The lesson and the practice get the same title, so the three belong together. */
  title: string;
  /** The admin can leave a lecture out. */
  selected: boolean;
  /** Nothing to work from: no text and no file. */
  isEmpty: boolean;
  lectureId: string | null;
  /** Lessons the AI wrote, waiting for the admin; the added ones leave the list. */
  drafts: AiLessonDraft[] | null;
  /** Added lessons whose tasks are not all written yet: the AI's limit ran out, or the run was stopped. */
  lessonsWithoutTasks: string[];
  /** The voice-over text, waiting for the admin; empty once it is saved. */
  narration: string | null;
  practiceId: string | null;
  notes: string[];
  error: string | null;
}

export interface BatchOptions {
  commands: AiCommand[];
  lessonsPerLecture: number;
  tasksPerLesson: number;
  /** One level for every task; null means from easy to hard. */
  taskLevel: WishLevel | null;
  /** The voice-over: Russian or English, the voices a computer has. */
  language: AiLanguage;
  /** The lessons and their tasks. */
  lessonLanguage: ContentLanguage;
  exampleLanguage: ExampleLanguage;
  wishes: string;
  /** Add lessons and voice-overs at once, without waiting for the admin's check. */
  autoAdd: boolean;
}

/** The free Gemini key allows a few requests a minute, so a pause usually helps; after three the limit of the day is used up. */
const LIMIT_PAUSE_MS = 60_000;
const MAX_PAUSES = 3;
const STOP_CHECK_MS = 500;
const PASSING_ERRORS = ['ai_quota', 'ai_busy'];
const isPassing = (err: unknown): boolean => PASSING_ERRORS.includes(apiErrorCode(err) ?? '');

/** Ends the whole run: the page was left, the admin stopped it, or the AI will not answer the next lectures either. */
class BatchStopped extends Error {}

export const sameTitle = (a: string, b: string): boolean => a.normalize('NFC').trim() === b.normalize('NFC').trim();

/** The lesson with this title in a section; undefined when there is none. */
export const lessonByTitle = (section: CourseSection | undefined, title: string): CourseLesson | undefined =>
  section?.lessons.find((l) => sameTitle(l.title, title));

export const lectureSection = (course: LessonCourseDetail): CourseSection | undefined =>
  course.sections.find((s) => isLectureSection(s.title));

/** Room for " (2)" at the end of a long title. */
const NUMBERED_TITLE = MAX_LESSON_TITLE - 5;

/** The lessons already made from a lecture: "1.4 if else", or "1.4 if else (2)" when there are several. */
export const lessonsOf = (course: LessonCourseDetail, title: string): CourseLesson[] => {
  const isNumbered = (lesson: CourseLesson) => {
    const base = lesson.title.match(/^(.*) \(\d+\)$/)?.[1];
    // A lecture may itself be called "Loops (2)": then the lesson with that title is its own.
    return base !== undefined && sameTitle(base, title.slice(0, NUMBERED_TITLE)) && !lessonByTitle(lectureSection(course), lesson.title);
  };
  return sectionFor('lesson', course)?.lessons.filter((l) => sameTitle(l.title, title) || isNumbered(l)) ?? [];
};

const lessonTitle = (title: string, n: number, total: number): string =>
  total === 1 ? title : `${title.slice(0, NUMBERED_TITLE)} (${n})`;

const isFile = (source: LectureSource): source is File => source instanceof File;

const newRow = (source: LectureSource): BatchRow => {
  const isEmpty = !isFile(source) && !source.content.trim() && source.files.length === 0;
  return {
    id: isFile(source) ? source.name : source.id,
    file: isFile(source) ? source : null,
    title: isFile(source) ? titleFromFile(source.name) : source.title,
    selected: !isEmpty,
    isEmpty,
    lectureId: isFile(source) ? null : source.id,
    drafts: null,
    lessonsWithoutTasks: [],
    narration: null,
    practiceId: null,
    notes: [],
    error: null,
  };
};

/**
 * Makes course material from lectures: new files or the course's own. run() finishes one lecture (its lesson, voice-over
 * and AI practice) and goes on to the next until none is left. The AI practice is saved at once; lessons and voice-overs
 * wait in the rows until save() is called, unless the admin chose to add them at once.
 */
export function useLectureBatch(initialCourse: LessonCourseDetail, sources: LectureSource[], onChanged: (course: LessonCourseDetail) => void) {
  const { t } = useLanguage();
  const [course, setCourse] = useState(initialCourse);
  const [rows, setRows] = useState<BatchRow[]>(() => sources.map(newRow));
  const [current, setCurrent] = useState<{ id: string; step: BatchStep } | null>(null);
  const [busy, setBusy] = useState<'running' | 'saving' | null>(null);
  const [pausing, setPausing] = useState(false);
  const [stopping, setStopping] = useState(false);
  // The long run outlives many renders, so it reads the newest values from here.
  const courseRef = useRef(initialCourse);
  const rowsRef = useRef(rows);
  const aliveRef = useRef(true);
  const stopRef = useRef(false);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const stop = () => {
    stopRef.current = true;
    setStopping(true);
  };
  const stopIfAsked = () => {
    if (!aliveRef.current || stopRef.current) throw new BatchStopped();
  };

  const patch = (id: string, change: Partial<BatchRow>) => {
    rowsRef.current = rowsRef.current.map((r) => (r.id === id ? { ...r, ...change } : r));
    setRows(rowsRef.current);
  };
  const rowOf = (id: string): BatchRow => rowsRef.current.find((r) => r.id === id)!;
  const addNote = (id: string, note: string) => patch(id, { notes: [...rowOf(id).notes, note] });

  const updateCourse = (next: LessonCourseDetail) => {
    courseRef.current = next;
    setCourse(next);
    onChanged(next);
  };

  /** Adds a lesson and returns it: the course that comes back has one lesson more than before. */
  const addLesson = async (section: CourseSection, title: string, content?: string): Promise<CourseLesson> => {
    const known = new Set(section.lessons.map((l) => l.id));
    const next = await adminApi.addCourseLesson(section.id, { title, content });
    updateCourse(next);
    const added = next.sections.find((s) => s.id === section.id)?.lessons.find((l) => !known.has(l.id));
    if (!added) throw new Error('The new lesson is missing in the answer.');
    return added;
  };

  /** Waits a minute, but not longer than until the admin presses "Stop". */
  const pause = async () => {
    setPausing(true);
    const end = Date.now() + LIMIT_PAUSE_MS;
    while (Date.now() < end && aliveRef.current && !stopRef.current) await new Promise((resolve) => window.setTimeout(resolve, STOP_CHECK_MS));
    setPausing(false);
  };

  /** Asks the AI; when its limit is used up for the moment, waits a minute and asks again. */
  const patiently = async <T,>(request: () => Promise<T>): Promise<T> => {
    for (let pauses = 0; ; pauses++) {
      stopIfAsked();
      try {
        return await request();
      } catch (err) {
        if (pauses === MAX_PAUSES || !isPassing(err)) throw err;
        await pause();
      }
    }
  };

  /** One step of one lecture. A failure is written in its row and the next step goes on, unless the AI itself is out. */
  const attempt = async (id: string, step: BatchStep, work: () => Promise<void>) => {
    stopIfAsked();
    setCurrent({ id, step });
    try {
      await work();
    } catch (err) {
      if (err instanceof BatchStopped) throw err;
      patch(id, { error: extractApiError(err) });
      if (isPassing(err) || apiErrorCode(err) === 'ai_unavailable') throw new BatchStopped();
    }
  };

  /** A lecture that is already in the course is used as it is, so the same folder can be sent twice. */
  const putLecture = async (id: string) => {
    const row = rowOf(id);
    if (!row.file) return;
    const file = row.file;
    const section = lectureSection(courseRef.current)!;
    const lecture = lessonByTitle(section, row.title) ?? (await addLesson(section, row.title));
    if (!lecture.files.some((f) => sameTitle(f.fileName, file.name))) updateCourse(await adminApi.uploadLessonFile(lecture.id, file));
    patch(id, { lectureId: lecture.id });
  };

  const writeLessons = async (id: string, options: BatchOptions) => {
    const { title } = rowOf(id);
    if (lessonsOf(courseRef.current, title).length > 0) {
      patch(id, { drafts: [] });
      return;
    }
    const drafts = await patiently(() =>
      aiApi.generateLessons({
        sourceLessonId: rowOf(id).lectureId!,
        instruction: options.wishes.trim() || undefined,
        count: options.lessonsPerLecture,
        language: options.lessonLanguage,
      }),
    );
    patch(id, { drafts: drafts.map((d, i) => ({ ...d, title: lessonTitle(title, i + 1, drafts.length) })) });
  };

  const writeNarration = async (id: string, options: BatchOptions) => {
    const lecture = lectureSection(courseRef.current)?.lessons.find((l) => l.id === rowOf(id).lectureId);
    if (lecture?.narration.trim()) {
      patch(id, { narration: '' });
      return;
    }
    patch(id, { narration: await patiently(() => aiApi.narration(rowOf(id).lectureId!, options.language)) });
  };

  const makePractice = async (id: string, options: BatchOptions) => {
    const { title } = rowOf(id);
    const section = sectionFor('practice', courseRef.current)!;
    // The same title as the lecture: by it the server gives the AI the right lecture.
    const lesson = lessonByTitle(section, title) ?? (await addLesson(section, title));
    if (!(await aiApi.lessonExample(lesson.id, options.exampleLanguage))) {
      const example = await patiently(() => aiApi.writeLessonExample(lesson.id, options.exampleLanguage));
      if (example.codeLanguage !== 'text') {
        const result = await runExample(example);
        if (!result.ok) addNote(id, `${t('example.broken')} ${result.error.message}`);
      }
    }
    patch(id, { practiceId: lesson.id });
  };

  const work = async (kind: 'running' | 'saving', job: () => Promise<void>) => {
    if (busy) return;
    stopRef.current = false;
    setBusy(kind);
    try {
      await job();
    } catch (err) {
      if (!(err instanceof BatchStopped)) throw err;
    } finally {
      setCurrent(null);
      setStopping(false);
      setBusy(null);
    }
  };

  const run = (options: BatchOptions) =>
    work('running', async () => {
      const ids = rowsRef.current.filter((r) => r.selected).map((r) => r.id);
      const wants = (command: AiCommand) => options.commands.includes(command);
      for (const id of ids) patch(id, { error: null });
      // Lecture 1 with everything made from it, then lecture 2, and so on to the last one.
      for (const id of ids) {
        if (!rowOf(id).lectureId) await attempt(id, 'lecture', () => putLecture(id));
        if (!rowOf(id).lectureId) continue;
        if (wants('lesson') && !rowOf(id).drafts) await attempt(id, 'lesson', () => writeLessons(id, options));
        if (rowOf(id).lessonsWithoutTasks.length > 0) await attempt(id, 'lesson', () => finishTasks(id, options));
        if (options.autoAdd && rowOf(id).drafts?.length) await attempt(id, 'lesson', () => saveLessons(id, options));
        if (wants('voice') && rowOf(id).narration === null) await attempt(id, 'voice', () => writeNarration(id, options));
        if (options.autoAdd && rowOf(id).narration?.trim()) await attempt(id, 'voice', () => saveNarration(id, options));
        if (wants('practice') && !rowOf(id).practiceId) await attempt(id, 'practice', () => makePractice(id, options));
      }
    });

  /**
   * Tasks for an added lesson: every one is checked in the browser, and only the working ones are saved. When the AI's
   * limit ends in the middle, the ready tasks are kept and the lesson stays in the list, so the next run writes the rest.
   */
  const addTasks = async (id: string, lessonId: string, options: BatchOptions) => {
    const lesson = courseRef.current.sections.flatMap((s) => s.lessons).find((l) => l.id === lessonId);
    const ready = lesson?.exercises ?? [];
    const missing = options.tasksPerLesson - ready.length;
    let problem = '';
    let stoppedBy: unknown = null;
    let working: LessonExercise[] = [];
    if (lesson && missing > 0) {
      const { tasks, checks } = await writePractice(
        { lessonId, count: missing, kind: 'auto', environment: 'editor', difficulty: options.taskLevel ?? undefined, deep: true, language: options.lessonLanguage },
        (n) => t('practice.rows', { n }),
        (e) => {
          if (e.type === 'error') problem = e.text;
        },
        undefined,
        async (request) => {
          // The writer asks again after a failure; when the limit is used up, that would only wait in vain.
          if (stoppedBy) throw stoppedBy;
          try {
            return await patiently(request);
          } catch (err) {
            if (err instanceof BatchStopped || isPassing(err)) stoppedBy = err;
            throw err;
          }
        },
      );
      working = tasks.filter((_, i) => checks[i].ok);
      if (working.length > 0) updateCourse(await adminApi.setLessonExercises(lessonId, [...ready, ...working]));
    }
    if (stoppedBy) throw stoppedBy;
    patch(id, { lessonsWithoutTasks: rowOf(id).lessonsWithoutTasks.filter((l) => l !== lessonId) });
    if (lesson) addNote(id, t('ai.batch.lessonAdded', { title: lesson.title, n: ready.length + working.length }) + (working.length < missing && problem ? ` ${problem}` : ''));
  };

  const finishTasks = async (id: string, options: BatchOptions) => {
    for (const lessonId of rowOf(id).lessonsWithoutTasks) await addTasks(id, lessonId, options);
  };

  const saveLessons = async (id: string, options: BatchOptions) => {
    for (const draft of rowOf(id).drafts ?? []) {
      stopIfAsked();
      const lesson = await addLesson(sectionFor('lesson', courseRef.current)!, draft.title.trim(), draft.content.trim());
      // Out of the list at once: if the tasks fail, a second press must not add the same lesson again.
      patch(id, { drafts: rowOf(id).drafts!.filter((d) => d !== draft), lessonsWithoutTasks: [...rowOf(id).lessonsWithoutTasks, lesson.id] });
      await addTasks(id, lesson.id, options);
    }
  };

  const saveNarration = async (id: string, options: BatchOptions) => {
    const { narration, lectureId } = rowOf(id);
    updateCourse(await adminApi.setLessonNarration(lectureId!, narration!.trim(), options.language));
    patch(id, { narration: '' });
  };

  const save = (options: BatchOptions) =>
    work('saving', async () => {
      for (const { id } of rowsRef.current) {
        patch(id, { error: null });
        if (rowOf(id).narration?.trim()) await attempt(id, 'voice', () => saveNarration(id, options));
        if (rowOf(id).drafts?.length) await attempt(id, 'lesson', () => saveLessons(id, options));
      }
    });

  return { course, rows, current, busy, pausing, stopping, patch, run, save, stop };
}
