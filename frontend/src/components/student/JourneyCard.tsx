import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import type { ApiState } from '../../lib/useApi';
import type { CourseSection, LessonCourse, LessonCourseDetail } from '../../types';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';
import { CoursePicker } from './CoursePicker';
import { LevelJourney, type JourneyState, type JourneyStep } from './LevelJourney';

const stateOf = (locked: boolean, done: number, total: number): JourneyState => {
  if (locked) return 'locked';
  return total > 0 && done === total ? 'done' : 'current';
};

/** A course added by an admin: one step for each of its sections ("Лекция", "Практика"…). */
const CourseSteps: React.FC<{ state: ApiState<LessonCourseDetail | null> }> = ({ state }) => {
  const { t } = useLanguage();

  if (state.error) return <ErrorState message={state.error} onRetry={() => void state.reload()} />;
  if (!state.data) return <Skeleton className="h-40 w-full" />;

  const sections = state.data.sections.filter((s) => s.lessons.length > 0);
  if (sections.length === 0) {
    return <p className="text-sm text-slate-500 dark:text-[#9AA3C4]">{t('lessonCourses.noLessons')}</p>;
  }

  const toStep = (s: CourseSection, index: number): JourneyStep => {
    const done = s.lessons.filter((l) => l.isCompleted).length;
    const next = s.lessons.find((l) => !l.isCompleted && !l.isLocked);
    const locked = s.lessons.every((l) => l.isLocked);
    return {
      key: s.id,
      badge: String(index + 1),
      title: s.title,
      // The lesson that comes next in this section.
      subtitle: next?.title ?? '',
      done,
      total: s.lessons.length,
      state: stateOf(locked, done, s.lessons.length),
    };
  };
  return <LevelJourney steps={sections.map(toStep)} />;
};

interface JourneyCardProps {
  courses: ApiState<LessonCourse[]>;
  /** The id of a course; null when the student has not joined any. */
  selected: string | null;
  /** The lessons of the selected course. */
  course: ApiState<LessonCourseDetail | null>;
  onSelect: (id: string) => void;
}

/** The learning path on the home page. It opens with the student's main course; they can look at another one. */
export const JourneyCard: React.FC<JourneyCardProps> = ({ courses, selected, course, onSelect }) => {
  const { t } = useLanguage();

  return (
    <div className="flex h-full flex-col">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('student.dashboard.learningPath')}</h2>
      {courses.data && selected && (
        <div className="mt-4">
          <CoursePicker courses={courses.data} value={selected} onChange={onSelect} />
        </div>
      )}

      <div className="mt-6 flex-1">
        {/* key: another course starts with a fresh component, so the old course's steps never flash. */}
        {selected ? (
          <CourseSteps key={selected} state={course} />
        ) : courses.error ? (
          <ErrorState message={courses.error} onRetry={() => void courses.reload()} />
        ) : courses.data ? (
          <p className="text-sm text-slate-500 dark:text-[#9AA3C4]">{t('myCourses.empty')}</p>
        ) : (
          <Skeleton className="h-40 w-full" />
        )}
      </div>

      <Link
        to={selected ? `/student/lessons/${selected}` : '/student/lessons'}
        className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-50 px-5 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:bg-[#2A2370] dark:text-[#C9C3FF] dark:hover:bg-[#352C8A]"
      >
        {t(selected ? 'lessonCourses.open' : 'myCourses.choose')}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
};
