import type { CourseCategory, LessonCourse } from '../types';

export const CLUSTERS: CourseCategory[] = ['cluster1', 'cluster2', 'cluster3', 'cluster4', 'cluster5'];
export const COURSE_CATEGORIES: CourseCategory[] = ['programming', ...CLUSTERS, 'languages'];

export const isCluster = (category: CourseCategory) => CLUSTERS.includes(category);
export const isCourseCategory = (value: unknown): value is CourseCategory => COURSE_CATEGORIES.includes(value as CourseCategory);

/** A server that does not know categories yet sends none: all its courses are about programming. */
export const categoryOf = (course: LessonCourse): CourseCategory => course.category ?? 'programming';
/** Only programming courses have code tasks, code editors and the AI practice; the others have questions. */
export const hasCode = (category: CourseCategory) => category === 'programming';
export const coursesIn = (courses: LessonCourse[], category: CourseCategory) => courses.filter((c) => categoryOf(c) === category);
