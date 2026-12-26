import { hasCode } from '../../lib/courseCategories';
import { isRunnable } from '../../lib/questions';
import type { CourseCategory, LessonExercise } from '../../types';
import { StudyPractice } from '../study/StudyPractice';
import { LessonPractice } from './LessonPractice';

/** Code editors for programming; every other subject, and a test on any subject, has the practice with one task at a time. */
export const practiceWindowFor = (tasks: LessonExercise[], category: CourseCategory) => {
  const isTest = tasks.some((x) => x.kind === 'choice');
  return tasks.some(isRunnable) || (hasCode(category) && !isTest) ? LessonPractice : StudyPractice;
};

/** The practice of this lesson ends with stars; a code editor only says whether the program works. */
export const givesStars = (tasks: LessonExercise[], category: CourseCategory) => tasks.length > 0 && practiceWindowFor(tasks, category) !== LessonPractice;
