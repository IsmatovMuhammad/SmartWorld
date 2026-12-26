import React, { useCallback, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Sparkles, SquareTerminal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { studentApi, tutorApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { categoryOf } from '../../lib/courseCategories';
import { mustPay } from '../../lib/coursePrice';
import { useApi } from '../../lib/useApi';
import type { CourseLesson } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { AsyncView } from '../ui/PageParts';
import { CourseBanner } from '../lessons/LessonCourseParts';
import { LessonText } from '../lessons/LessonText';
import { LessonFileList, isPdf } from '../lessons/LessonFiles';
import { ListenButton } from '../lessons/LessonNarration';
import { isAiPracticeSection, startSectionId } from '../lessons/CourseSections';
import { CourseLessonList } from './CourseLessonList';
import { CourseUnlock } from './CourseUnlock';
import { CourseWelcome } from './CourseWelcome';
import { SectionPicker } from './SectionPicker';
import { LectureViewer } from '../lessons/LectureViewer';
import { LessonExampleView } from '../lessons/LessonExampleView';
import { practiceWindowFor } from '../lessons/practiceWindowFor';

interface CourseStudyProps {
  courseId: string;
  /** The name to show when the course is opened inside another one ("SQL for .NET"). */
  title?: string;
  /** Where the link above the course leads, and its text. */
  backTo: string;
  backLabel: string;
}

/** Studying one course: the student walks its lesson path, reads each lesson and marks it learned. */
export const CourseStudy: React.FC<CourseStudyProps> = ({ courseId, title, backTo, backLabel }) => {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => studentApi.lessonCourse(courseId), [courseId]);
  const [reading, setReading] = useState<CourseLesson | null>(null);
  const [saving, setSaving] = useState(false);
  /** The student has just paid for the course, so Leo greets them. */
  const [justOpened, setJustOpened] = useState(false);
  const [sectionId, setSectionId] = useState<string | null>(null);
  /** The lesson whose terminal practice is open. */
  const [practicing, setPracticing] = useState<CourseLesson | null>(null);

  /** The lesson whose AI example is open; the tasks follow when the student came for the practice. */
  const [example, setExample] = useState<{ lesson: CourseLesson; thenTasks: boolean } | null>(null);

  /** Only the lessons of the "Практика с AI" section have the AI example. */
  const readingSection = state.data?.sections.find((s) => s.lessons.some((l) => l.id === reading?.id));
  const hasExample = readingSection !== undefined && isAiPracticeSection(readingSection);

  const closeExample = useCallback(() => setExample(null), []);
  // Escape reaches every open window: while the practice or the example is on top, the lesson under it stays.
  const covered = practicing !== null || example !== null;
  const closeReading = useCallback(() => {
    if (!covered) setReading(null);
  }, [covered]);
  const closePractice = useCallback(() => setPracticing(null), []);

  /** Closes the lesson and shows the section with the next one: after a lecture, its lesson; then the AI practice. */
  const showNextLesson = () => {
    setSectionId(null);
    setPracticing(null);
    setReading(null);
  };

  /**
   * "Я выучил": a lesson with practice tasks first opens the practice; it counts once they are solved. In the
   * "Практика с AI" section the practice begins with the AI example. A finished lesson only leads on to the next one.
   */
  const markDone = () => {
    if (!reading) return;
    if (reading.isCompleted) return showNextLesson();
    if (reading.exercises.length > 0) {
      if (hasExample) setExample({ lesson: reading, thenTasks: true });
      else setPracticing(reading);
      return;
    }
    void complete(reading);
  };

  const complete = async (lesson: CourseLesson, stars?: number) => {
    setSaving(true);
    try {
      state.setData(await studentApi.completeCourseLesson(lesson.id, stars));
      showNextLesson();
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  /** The practice was done again with a better result: the window stays open, only the stars in the list change. */
  const saveStars = async (lesson: CourseLesson, stars: number) => {
    try {
      state.setData(await studentApi.completeCourseLesson(lesson.id, stars));
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const Practice = practiceWindowFor(practicing?.exercises ?? [], state.data ? categoryOf(state.data) : 'programming');

  return (
    <div className="mx-auto max-w-5xl pb-10">
      <Link
        to={backTo}
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {backLabel}
      </Link>
      <AsyncView state={state}>
        {(course) => {
          if (mustPay(course)) {
            // The server leaves only the free first lesson open.
            const freeLesson = course.sections.flatMap((s) => s.lessons).find((l) => !l.isLocked);
            return (
              <div className="space-y-8">
                <CourseBanner course={title ? { ...course, title } : course} />
                {freeLesson && <CourseLessonList lessons={[freeLesson]} category={categoryOf(course)} onRead={setReading} caption={t('courseUnlock.freeLesson')} />}
                <CourseUnlock
                  course={course}
                  freeLesson={freeLesson}
                  onOpened={(opened) => {
                    setJustOpened(true);
                    state.setData(opened);
                  }}
                  onOutdated={() => void state.reload()}
                />
              </div>
            );
          }
          // Until the student picks a section, show the one with their next lesson.
          // An empty section has nothing to open, so the student does not see it.
          const sections = course.sections.filter((s) => s.lessons.length > 0);
          const active = sections.find((s) => s.id === (sectionId ?? startSectionId(course))) ?? sections[0];
          return (
            <div className="space-y-8">
              <CourseWelcome course={title ? { ...course, title } : course} onEnrolled={state.setData} sectionCount={sections.length} justOpened={justOpened} />
              <CourseBanner course={title ? { ...course, title } : course} showProgress />
              {sections.length > 1 && <SectionPicker sections={sections} activeId={active.id} onSelect={setSectionId} />}
              {sections.length === 1 && <h2 className="text-xl font-bold text-slate-900 dark:text-white">{active.title}</h2>}
              <CourseLessonList key={active?.id} lessons={active?.lessons ?? []} category={categoryOf(course)} onRead={setReading} />
            </div>
          );
        }}
      </AsyncView>

      {/* A lesson with a lecture PDF opens as big slides; any other lesson in the usual window. */}
      {reading?.files.some(isPdf) && (
        <LectureViewer lesson={reading} saving={saving} onDone={markDone} onExample={hasExample ? () => setExample({ lesson: reading, thenTasks: false }) : undefined} onPracticeAgain={() => setPracticing(reading)} onClose={closeReading} />
      )}
      {example && (
        <LessonExampleView
          key={example.lesson.id}
          lessonId={example.lesson.id}
          title={example.lesson.title}
          load={() => tutorApi.openExample(example.lesson.id, language)}
          onContinue={
            example.thenTasks
              ? () => {
                  setPracticing(example.lesson);
                  setExample(null);
                }
              : undefined
          }
          onClose={closeExample}
        />
      )}
      {practicing && (
        <Practice
          lesson={practicing}
          saving={saving}
          onDone={practicing.isCompleted ? undefined : (stars?: number) => void complete(practicing, stars)}
          onBetter={practicing.isCompleted ? (stars: number) => void saveStars(practicing, stars) : undefined}
          onClose={closePractice}
        />
      )}
      <Modal
        open={reading !== null && !reading.files.some(isPdf)}
        onClose={closeReading}
        title={reading?.title ?? ''}
        maxWidth="lg"
        footer={
          reading && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {hasExample && (
                <Button variant="outline" onClick={() => setExample({ lesson: reading, thenTasks: false })} leftIcon={<Sparkles className="h-4 w-4 text-indigo-500" />}>
                  {t('example.open')}
                </Button>
              )}
              <Button variant="outline" size="lg" className="max-sm:hidden" onClick={() => setReading(null)}>
                {t('common.close')}
              </Button>
              {reading.isCompleted && reading.exercises.length > 0 && (
                <Button variant="outline" size="lg" className="max-sm:w-full" onClick={() => setPracticing(reading)} leftIcon={<SquareTerminal className="h-4 w-4" />}>
                  {t('practice.openAgain')}
                </Button>
              )}
              {reading.isCompleted ? (
                <button type="button" onClick={markDone} title={t('lessonCourses.toNext')} className="inline-flex h-11 items-center justify-center max-sm:order-first max-sm:w-full gap-1.5 rounded-xl bg-amber-50 px-4 text-sm font-bold text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 cursor-pointer transition hover:brightness-95">
                  <Check className="h-4 w-4" strokeWidth={3} />
                  {t('lessonCourses.done')}
                  <ChevronRight className="h-4 w-4" strokeWidth={3} />
                </button>
              ) : (
                <Button
                  size="lg"
                  className="max-sm:order-first max-sm:w-full"
                  isLoading={saving}
                  onClick={markDone}
                  leftIcon={reading.exercises.length > 0 ? <SquareTerminal className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                >
                  {reading.exercises.length > 0 ? t('practice.open') : t('lessonCourses.markDone')}
                </Button>
              )}
            </div>
          )
        }
      >
        {reading && (
          <div className="space-y-5">
            {reading.narration && <ListenButton text={reading.narration} language={reading.narrationLanguage} />}
            {reading.content.trim() ? (
              <LessonText text={reading.content} className="text-slate-700 dark:text-slate-200" />
            ) : (
              reading.files.length === 0 && <p className="text-slate-400">{t('lessonCourses.noText')}</p>
            )}
            {reading.files.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('lessonCourses.files')}</p>
                <LessonFileList files={reading.files} previews />
              </div>
            )}
            {reading.exercises.length > 0 && (
              <div className="flex items-center gap-3 rounded-2xl bg-slate-900 p-3 text-white dark:bg-black/40">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/25 text-indigo-300">
                  <SquareTerminal className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold">{t('practice.title')}</p>
                  <p className="text-xs text-slate-400">
                    {reading.isCompleted ? t('practice.count', { n: reading.exercises.length }) : t('practice.needPractice')}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
