import React from 'react';
import { cn } from '../../lib/format';
import type { LessonCourse } from '../../types';
import { CourseIconGlyph, CourseImage } from './CourseImage';

/**
 * The picture of a course on a white tile. An uploaded picture is shown whole ("contain"),
 * so a logo is never cut at the edges. Without a picture it is the course's icon.
 */
export const CourseThumb: React.FC<{ course: LessonCourse; className?: string }> = ({ course, className }) => (
  <span aria-hidden="true" className={cn('flex shrink-0 items-center justify-center overflow-hidden bg-white', className)}>
    {course.hasImage ? (
      <CourseImage courseId={course.id} version={course.imageVersion} alt="" className="h-full w-full object-contain!" />
    ) : (
      <span className="flex" style={{ color: course.color }}>
        <CourseIconGlyph value={course.emoji} className="h-[1.2em] w-[1.2em]" />
      </span>
    )}
  </span>
);
