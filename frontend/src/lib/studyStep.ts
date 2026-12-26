import type { LessonCourse, LessonCourseDetail } from '../types';

/** What the home page offers to continue with: the next lesson of a course and how far the student is. */
export interface StudyStep {
  course: LessonCourse;
  /** The next lesson; undefined when nothing is open. */
  title?: string;
  to: string;
  done: number;
  total: number;
}

export function courseStep(course: LessonCourseDetail): StudyStep {
  const next = course.sections.flatMap((s) => s.lessons).find((l) => !l.isCompleted && !l.isLocked);
  return {
    course,
    title: next?.title,
    to: `/student/lessons/${course.id}`,
    done: course.completedLessons,
    total: course.lessonCount,
  };
}
