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

/** ISO date-time → value for <input type="datetime-local"> in the user's time zone. */
export function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value of <input type="datetime-local"> → ISO string in UTC. */
export function fromDateTimeLocal(value: string): string {
  return new Date(value).toISOString();
}

/** Today's date in the user's time zone, yyyy-MM-dd. */
export function localDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
