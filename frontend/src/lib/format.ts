export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Course colors are stored as #RRGGBB; returns the color with an alpha channel for tinted backgrounds. */
export function withAlpha(hex: string | null | undefined, alpha: number): string {
  const color = /^#[0-9a-f]{6}$/i.test(hex ?? '') ? (hex as string) : '#4F46E5';
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${color}${a}`;
}

export const DEFAULT_COURSE_COLOR = '#4F46E5';
