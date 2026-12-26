import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { bundleDeal, mustPay } from '../../lib/coursePrice';
import { rememberKnowsFirst, saysKnowsFirst } from '../../lib/knownCourses';
import { useApi } from '../../lib/useApi';
import type { IncludedCourse, LessonCourse } from '../../types';
import { IncludedCourseGrid } from '../lessons/IncludedCourseGrid';
import { AsyncView } from '../ui/PageParts';
import { BundleOffer } from './BundleOffer';
import { CourseWelcome } from './CourseWelcome';
import { KnowFirstDialog } from './KnowFirstDialog';

const isFinished = ({ lessonCount, completedLessons }: LessonCourse) => lessonCount > 0 && completedLessons === lessonCount;

/**
 * The first screen of a course with other courses inside. The inner courses open at once; before the main course
 * the student is asked whether they know the first ones, unless these are finished or the student has said so before.
 */
export const CourseChoice: React.FC<{
  courseId: string;
  items: IncludedCourse[];
  /** Loads the inner courses again after a purchase. */
  onChanged: () => Promise<void>;
}> = ({ courseId, items, onChanged }) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const state = useApi(() => studentApi.lessonCourse(courseId), [courseId]);
  const [asking, setAsking] = useState(false);

  const userId = user?.userId ?? '';
  const next = items.find((i) => !isFinished(i.course));
  const linkTo = (id: string) => `/student/lessons/${courseId}?open=${id}`;

  const openMain = (event: React.MouseEvent) => {
    if (!next || saysKnowsFirst(userId, courseId)) return;
    event.preventDefault();
    setAsking(true);
  };

  const reload = async () => {
    await Promise.all([onChanged(), state.reload()]);
  };

  const confirmKnows = () => {
    rememberKnowsFirst(userId, courseId);
    navigate(linkTo(courseId));
  };

  return (
    <div className="pb-10">
      <Link
        to="/student/lessons"
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('lessonCourses.back')}
      </Link>
      <AsyncView state={state}>
        {(outer) => {
          const deal = bundleDeal(outer, items);
          return (
          <>
            {!mustPay(outer) && <CourseWelcome course={outer} onEnrolled={state.setData} />}
            <IncludedCourseGrid outer={outer} items={items} showProgress linkTo={linkTo} onOpenOuter={openMain}>
              {deal && <BundleOffer courseId={courseId} deal={deal} onChanged={reload} />}
            </IncludedCourseGrid>
            <KnowFirstDialog
              open={asking}
              courseName={outer.title}
              items={items}
              next={next}
              onKnow={confirmKnows}
              onStartNext={() => next && navigate(linkTo(next.course.id))}
              onClose={() => setAsking(false)}
            />
          </>
          );
        }}
      </AsyncView>
    </div>
  );
};
