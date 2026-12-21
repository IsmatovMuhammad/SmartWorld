import React, { useEffect, useState } from 'react';
import { Bot, BrainCircuit, CodeXml, Cpu } from 'lucide-react';
import { lessonFilesApi } from '../../lib/api';

/**
 * Pictures a course can use as its icon without uploading anything. Values are stored in the course's
 * Emoji field: a plain emoji, or "icon:<name>" for one of the drawn icons below.
 */
export const COURSE_ICON_PRESETS = ['📘', '💻', '🧮', '🌍', '🔬', 'icon:cpu', 'icon:code', 'icon:ai', 'icon:robot'];

interface DrawnIcon {
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  /** Two colors of the badge gradient, light to deep, and the 3D edge under it. */
  from: string;
  to: string;
  edge: string;
}

const DRAWN_ICONS: Record<string, DrawnIcon> = {
  'icon:cpu': { Icon: Cpu, label: 'Microprocessor', from: '#38BDF8', to: '#2563EB', edge: '#1D4ED8' },
  'icon:code': { Icon: CodeXml, label: 'Programming', from: '#34D399', to: '#059669', edge: '#047857' },
  'icon:ai': { Icon: BrainCircuit, label: 'Neural networks', from: '#E879F9', to: '#7C3AED', edge: '#6D28D9' },
  'icon:robot': { Icon: Bot, label: 'Robotics / AI', from: '#FBBF24', to: '#F97316', edge: '#EA580C' },
};

/**
 * A course icon value as a picture. An emoji is shown as is. A drawn icon is either "plain"
 * (a white glyph, for colored backgrounds) or a "badge": a glossy gradient tile with a 3D edge,
 * so it sits next to the colorful emoji without looking flat.
 */
export const CourseIconGlyph: React.FC<{ value: string; className?: string; variant?: 'plain' | 'badge' }> = ({
  value,
  className,
  variant = 'plain',
}) => {
  const drawn = DRAWN_ICONS[value];
  if (!drawn) return <>{value}</>;
  const { Icon, label, from, to, edge } = drawn;
  if (variant === 'plain') {
    return (
      <span role="img" aria-label={label} className="inline-flex drop-shadow-sm">
        <Icon className={className ?? 'h-8 w-8'} strokeWidth={2.2} />
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label={label}
      className={`relative inline-flex items-center justify-center overflow-hidden rounded-[30%] text-white ${className ?? 'h-11 w-11'}`}
      style={{ backgroundImage: `linear-gradient(145deg, ${from}, ${to})`, boxShadow: `0 10px 24px -12px ${edge}, 0 6px 12px -4px ${to}99` }}
    >
      {/* Soft gloss on the top half. */}
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 to-transparent" />
      <Icon className="relative h-[58%] w-[58%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]" strokeWidth={2.4} />
    </span>
  );
};

/** Same limit as the server (LessonCourseService.MaxImageBytes). */
export const MAX_COURSE_IMAGE_BYTES = 5 * 1024 * 1024;
export const COURSE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/**
 * A course's uploaded picture, fetched with the user's token. `version` changes when the picture
 * is replaced, so the new one is loaded.
 */
export const CourseImage: React.FC<{ courseId: string; version?: string | null; alt: string; className?: string }> = ({
  courseId,
  version,
  alt,
  className,
}) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl: string | null = null;
    let alive = true;
    setUrl(null);
    lessonFilesApi
      .courseImage(courseId)
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [courseId, version]);
  if (!url) return <div className={`animate-pulse bg-white/30 ${className ?? ''}`} />;
  return <img src={url} alt={alt} draggable={false} className={`object-cover ${className ?? ''}`} />;
};

/** A picture chosen on this computer but not uploaded yet. */
export const LocalImage: React.FC<{ file: File; alt: string; className?: string }> = ({ file, alt, className }) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url ? <img src={url} alt={alt} className={`object-cover ${className ?? ''}`} /> : null;
};
