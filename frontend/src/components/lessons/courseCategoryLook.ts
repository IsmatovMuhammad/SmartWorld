import { Code2, GraduationCap, Languages } from 'lucide-react';
import { isCluster } from '../../lib/courseCategories';
import type { CourseCategory } from '../../types';

/** The colors are dark enough for white text on them. */
export const PART_LOOK = {
  programming: { icon: Code2, color: '#4B3BD1' },
  clusters: { icon: GraduationCap, color: '#0F766E' },
  languages: { icon: Languages, color: '#C2410C' },
};

export type CoursePart = keyof typeof PART_LOOK;

export const partOf = (category: CourseCategory): CoursePart => (isCluster(category) ? 'clusters' : (category as 'programming' | 'languages'));

/** From the color to a darker shade of it. */
export const colorPanel = (color: string) => ({ background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 62%, #0B1024))` });
