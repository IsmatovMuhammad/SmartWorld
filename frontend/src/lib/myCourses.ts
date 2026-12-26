import type { LessonCourse } from '../types';

export interface MyCourse {
  course: LessonCourse;
  /** The page where the student continues. */
  to: string;
}

const isFinished = ({ course }: MyCourse) => course.lessonCount > 0 && course.completedLessons === course.lessonCount;

/** The courses the student has joined, the most studied first, split into those still going on and the finished ones. */
export function myCourses(courses: LessonCourse[]) {
  const joined: MyCourse[] = courses.filter((c) => c.isEnrolled).map((course) => ({ course, to: `/student/lessons/${course.id}` }));
  const sorted = [...joined].sort((a, b) => b.course.completedLessons - a.course.completedLessons);
  return {
    studying: sorted.filter((c) => !isFinished(c)),
    finished: sorted.filter(isFinished),
    lessonsDone: joined.reduce((sum, c) => sum + c.course.completedLessons, 0),
  };
}
