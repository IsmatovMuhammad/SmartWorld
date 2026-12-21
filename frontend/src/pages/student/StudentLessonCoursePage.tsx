import React, { useCallback, useState } from 'react';
import { ArrowLeft, Check, SquareTerminal } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { studentApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { CourseLesson } from '../../types';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { AsyncView } from '../../components/ui/PageParts';
import { CourseBanner, LessonCoursePath } from '../../components/lessons/LessonCourseParts';
import { LessonFileList, isPdf } from '../../components/lessons/LessonFiles';
import { ListenButton } from '../../components/lessons/LessonNarration';
import { SectionTabs, startSectionId } from '../../components/lessons/CourseSections';
import { LectureViewer } from '../../components/lessons/LectureViewer';
import { LessonPractice } from '../../components/lessons/LessonPractice';

/** A course added by an admin: the student walks its lesson path, reads each lesson and marks it learned. */
export const StudentLessonCoursePage: React.FC = () => {
  const { courseId = '' } = useParams();
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const state = useApi(() => studentApi.lessonCourse(courseId), [courseId]);
  const [reading, setReading] = useState<CourseLesson | null>(null);
  const [saving, setSaving] = useState(false);
  const [sectionId, setSectionId] = useState<string | null>(null);
  /** The lesson whose terminal practice is open. */
  const [practicing, setPracticing] = useState<CourseLesson | null>(null);

  const closeReading = useCallback(() => setReading(null), []);
  const closePractice = useCallback(() => setPracticing(null), []);

  /** "Я выучил": a lesson with practice tasks first opens the terminal; it counts once they are solved. */
  const markDone = () => {
    if (!reading) return;
    if (reading.exercises.length > 0 && !reading.isCompleted) {
      setPracticing(reading);
      return;
    }
    void complete(reading);
  };

  const complete = async (lesson: CourseLesson) => {
    setSaving(true);
    try {
      state.setData(await studentApi.completeCourseLesson(lesson.id));
      setPracticing(null);
      setReading(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl" style={{ fontFamily: "'Nunito', sans-serif" }}>
      <button
        type="button"
        onClick={() => navigate('/student/lessons')}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('lessonCourses.back')}
      </button>
      <AsyncView state={state}>
        {(course) => (
          <div className="space-y-6">
            <CourseBanner course={course} showProgress />
            {(() => {
              // Until the student picks a tab, show the section with their next lesson.
              const active = course.sections.find((s) => s.id === sectionId) ?? course.sections.find((s) => s.id === startSectionId(course));
              return (
                <>
                  {course.sections.length > 1 && (
                    <SectionTabs course={course} activeId={active?.id ?? null} onSelect={setSectionId} student />
                  )}
                  {active && (
                    <>
                      {course.sections.length === 1 && (
                        <p className="text-lg font-extrabold text-slate-800 dark:text-white">{active.title}</p>
                      )}
                      <LessonCoursePath key={active.id} course={course} lessons={active.lessons} onRead={setReading} />
                    </>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </AsyncView>

      {/* A lesson with a lecture PDF opens as big slides; any other lesson in the usual window. */}
      {reading?.files.some(isPdf) && (
        <LectureViewer lesson={reading} saving={saving} onDone={markDone} onClose={closeReading} />
      )}
      {practicing && (
        <LessonPractice
          lesson={practicing}
          saving={saving}
          onDone={practicing.isCompleted ? undefined : () => void complete(practicing)}
          onClose={closePractice}
        />
      )}
      <Modal open={reading !== null && !reading.files.some(isPdf)} onClose={closeReading} title={reading?.title ?? ''} maxWidth="lg">
        {reading && (
          <div className="space-y-5">
            {reading.narration && <ListenButton text={reading.narration} language={reading.narrationLanguage} />}
            <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
              {reading.content || (reading.files.length === 0 && <span className="text-slate-400">{t('lessonCourses.noText')}</span>)}
            </div>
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
                {reading.isCompleted && (
                  <button
                    type="button"
                    onClick={() => setPracticing(reading)}
                    className="rounded-xl bg-white/10 px-3 py-2 text-xs font-extrabold hover:bg-white/20"
                  >
                    {t('practice.openAgain')}
                  </button>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReading(null)}>
                {t('common.close')}
              </Button>
              {reading.isCompleted ? (
                <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-50 px-4 text-sm font-bold text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
                  <Check className="h-4 w-4" strokeWidth={3} />
                  {t('lessonCourses.done')}
                </span>
              ) : (
                <Button
                  isLoading={saving}
                  onClick={markDone}
                  leftIcon={reading.exercises.length > 0 ? <SquareTerminal className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                >
                  {reading.exercises.length > 0 ? t('practice.open') : t('lessonCourses.markDone')}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
