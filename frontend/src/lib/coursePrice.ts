import type { IncludedCourse, LessonCourse } from '../types';

/** A course with a price that the student has not opened yet. */
export const mustPay = (course: LessonCourse) => !course.isEnrolled && course.price > 0;

/** All the courses the student does not have yet, for one lower price. */
export interface BundleDeal {
  count: number;
  price: number;
  /** What the same courses cost one by one. */
  usualPrice: number;
  /** False while a course has no lessons: the server does not sell it yet. */
  isReady: boolean;
}

/** Null when buying together saves nothing. The server counts the price again before it takes money. */
export function bundleDeal(outer: LessonCourse, items: IncludedCourse[]): BundleDeal | null {
  const missing = [...items.map((i) => i.course), outer].filter(mustPay);
  const usualPrice = missing.reduce((sum, c) => sum + c.price, 0);
  const price = outer.bundlePrice;
  if (price == null || price >= usualPrice) return null;
  return { count: missing.length, price, usualPrice, isReady: missing.every((c) => c.lessonCount > 0) };
}
