import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, Check, ChevronLeft, ChevronRight, Loader2, MessageSquare, MessageSquareText } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { teacherApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { cn } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { JournalDay, JournalRow } from '../../types';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, FormSelect, FormTextarea, PageHeader } from '../../components/ui/PageParts';
import { JournalChart, SERIES_COLORS, type JournalSeries } from '../../components/journal/JournalChart';

const MAX_TOTAL = 100;

/** dd.MM.yyyy from yyyy-MM-dd. */
const dmy = (iso: string) => iso.split('-').reverse().join('.');

const totalOf = (row: JournalRow) => {
  const marked = row.days.filter((d) => d.present || d.score != null || d.comment);
  if (marked.length === 0 && !row.bonus && row.exam == null) return null;
  const sum = row.days.reduce((a, d) => a + (d.score ?? 0) + (d.present ? 1 : 0), 0) + (row.bonus || 0) + (row.exam ?? 0);
  return Math.min(sum, MAX_TOTAL);
};

const totalTone = (n: number) =>
  n >= 90
    ? 'bg-emerald-100 text-emerald-800 dark:bg-[#1E4D3A] dark:text-[#8FE3B8]'
    : n >= 80
      ? 'bg-amber-100 text-amber-800 dark:bg-[#5A4A22] dark:text-[#F5D78A]'
      : n >= 60
        ? 'bg-orange-100 text-orange-800 dark:bg-[#5A3026] dark:text-[#F4A98E]'
        : 'bg-rose-100 text-rose-800 dark:bg-[#5E1F27] dark:text-[#F7A1AC]';

const cellBorder = 'border-slate-200 dark:border-[#232D52]';
const fieldBase =
  'h-8 rounded-lg border border-slate-200 bg-white text-[13px] text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100';
const checkbox = 'h-4 w-4 cursor-pointer rounded accent-sky-500 disabled:cursor-not-allowed disabled:opacity-40';

/** The weekly grid: attendance, day marks and comments, then bonus, exam and the total. */
const WeekGrid: React.FC<{ groupId: string; onSaved: () => void }> = ({ groupId, onSaved }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [week, setWeek] = useState<number | undefined>(undefined);
  const state = useApi(() => teacherApi.journalWeek(groupId, week), [groupId, week]);
  const [rows, setRows] = useState<JournalRow[]>([]);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [comment, setComment] = useState<{ studentId: string; name: string; date: string; text: string } | null>(null);

  // Every change is saved on its own, shortly after the teacher stops changing things.
  const rowsRef = useRef<JournalRow[]>([]);
  const weekRef = useRef<number | null>(null);
  const timer = useRef<number | null>(null);
  const inFlight = useRef(false);
  const again = useRef(false);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  useEffect(() => {
    if (state.data) {
      rowsRef.current = state.data.rows;
      weekRef.current = state.data.week;
      setRows(state.data.rows);
      setStatus('idle');
    }
  }, [state.data]);

  const flush = useCallback(async () => {
    if (timer.current != null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const w = weekRef.current;
    if (w == null) return;
    if (inFlight.current) {
      again.current = true;
      return;
    }
    inFlight.current = true;
    setStatus('saving');
    try {
      await teacherApi.saveJournalWeek(groupId, w, {
        rows: rowsRef.current.map((r) => ({ studentId: r.studentId, days: r.days, bonus: r.bonus || 0, exam: r.exam ?? null })),
      });
      setStatus('saved');
      onSavedRef.current();
    } catch (err) {
      setStatus('error');
      toast(extractApiError(err), 'error');
    } finally {
      inFlight.current = false;
      if (again.current) {
        again.current = false;
        void flush();
      }
    }
  }, [groupId, toast]);

  // Save what is waiting before leaving the week or the page.
  useEffect(() => () => {
    if (timer.current != null) void flush();
  }, [flush, week]);

  const update = (fn: (rs: JournalRow[]) => JournalRow[], delay = 500) => {
    const next = fn(rowsRef.current);
    rowsRef.current = next;
    setRows(next);
    setStatus('saving');
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), delay);
  };

  const patchDay = (studentId: string, date: string, patch: Partial<JournalDay>) =>
    update((rs) => rs.map((r) => (r.studentId !== studentId ? r : { ...r, days: r.days.map((d) => (d.date === date ? { ...d, ...patch } : d)) })));
  const patchRow = (studentId: string, patch: Partial<JournalRow>) =>
    update((rs) => rs.map((r) => (r.studentId === studentId ? { ...r, ...patch } : r)), 900);
  const setAllPresent = (date: string, present: boolean) =>
    update((rs) => rs.map((r) => ({ ...r, days: r.days.map((d) => (d.date === date ? { ...d, present } : d)) })));

  const go = (w: number) => setWeek(w);

  return (
    <AsyncView state={state}>
      {(w) => {
        const future = (date: string) => date > w.today;
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" aria-label={t('journal.prevWeek')} title={t('journal.prevWeek')} disabled={w.week <= 1} onClick={() => go(w.week - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="min-w-44 text-center">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{t('journal.week', { n: w.week })}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{dmy(w.days[0])} – {dmy(w.days[w.days.length - 1])}</p>
                </div>
                <Button variant="outline" size="sm" aria-label={t('journal.nextWeek')} title={t('journal.nextWeek')} disabled={w.week >= w.currentWeek} onClick={() => go(w.week + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium" aria-live="polite">
                {status === 'saving' && (
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('journal.saving')}
                  </span>
                )}
                {status === 'saved' && (
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" /> {t('journal.autoSaved')}
                  </span>
                )}
                {status === 'error' && (
                  <button type="button" onClick={() => void flush()} className="cursor-pointer text-rose-600 underline dark:text-rose-400">
                    {t('journal.saveFailed')}
                  </button>
                )}
              </div>
            </div>

            {rows.length === 0 ? (
              <EmptyState icon={<BookMarked className="h-6 w-6" />} title={t('journal.noStudents')} />
            ) : (
              <div className={cn('overflow-x-auto rounded-2xl border bg-white dark:bg-[#141C36]', cellBorder)}>
                <table className="w-full min-w-[900px] table-fixed border-collapse text-sm">
                  <thead className="bg-slate-50 text-slate-700 dark:bg-[#0F1530] dark:text-slate-200">
                    <tr>
                      <th rowSpan={2} className={cn('sticky left-0 z-10 w-44 border-r border-b bg-slate-50 px-3 text-left text-xs font-bold tracking-wider uppercase dark:bg-[#0F1530]', cellBorder)}>
                        {t('journal.students')}
                      </th>
                      {w.days.map((d) => (
                        <th key={d} colSpan={2} className={cn('border-r border-b px-1 py-2 text-[13px] font-bold', cellBorder)}>{dmy(d)}</th>
                      ))}
                      <th colSpan={4} className={cn('border-b px-1 py-2 text-[13px] font-bold', cellBorder)}>{t('journal.endOfWeek')}</th>
                    </tr>
                    <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {w.days.map((d) => {
                        const all = rows.every((r) => r.days.find((x) => x.date === d)?.present);
                        return (
                          <React.Fragment key={d}>
                            <th className={cn('border-r border-b px-1 py-1.5', cellBorder)}>
                              <label className="inline-flex items-center gap-1">
                                <input type="checkbox" className={checkbox} checked={all} disabled={future(d)} aria-label={t('journal.markAllDay', { date: dmy(d) })}
                                  onChange={(e) => setAllPresent(d, e.target.checked)} />
                                {t('journal.att')}
                              </label>
                            </th>
                            <th className={cn('border-r border-b px-1 py-1.5', cellBorder)}>{t('journal.score')}</th>
                          </React.Fragment>
                        );
                      })}
                      <th className={cn('border-r border-b px-1 py-1.5', cellBorder)}>{t('journal.att')}</th>
                      <th className={cn('border-r border-b px-1 py-1.5', cellBorder)}>{t('journal.bonus')}</th>
                      <th className={cn('border-r border-b px-1 py-1.5', cellBorder)}>{t('journal.exam')}</th>
                      <th className={cn('border-b px-1 py-1.5', cellBorder)}>{t('journal.total')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => {
                      const total = totalOf(r);
                      const presentCount = r.days.filter((d) => d.present).length;
                      return (
                        <tr key={r.studentId} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-[#18214A]/60">
                          <td className={cn('sticky left-0 z-10 truncate border-r border-b bg-white px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-slate-800 dark:bg-[#141C36] dark:text-slate-100', cellBorder)}>
                            {i + 1}. {r.name}
                          </td>
                          {r.days.map((d) => {
                            const locked = future(d.date);
                            return (
                              <React.Fragment key={d.date}>
                                <td className={cn('border-r border-b px-1 py-1.5', cellBorder)}>
                                  <div className="flex items-center justify-center gap-1">
                                    <button
                                      type="button"
                                      disabled={locked}
                                      onClick={() => setComment({ studentId: r.studentId, name: r.name, date: d.date, text: d.comment ?? '' })}
                                      aria-label={t('journal.dayComment', { name: r.name, date: dmy(d.date) })}
                                      title={d.comment || t('journal.dayComment', { name: r.name, date: dmy(d.date) })}
                                      className={cn(
                                        'cursor-pointer rounded p-0.5 transition disabled:cursor-not-allowed disabled:opacity-40',
                                        d.comment ? 'text-indigo-500 dark:text-[#8B7CFF]' : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300',
                                      )}
                                    >
                                      {d.comment ? <MessageSquareText className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
                                    </button>
                                    <input type="checkbox" className={checkbox} checked={d.present} disabled={locked}
                                      aria-label={`${r.name} · ${dmy(d.date)} · ${t('journal.att')}`}
                                      onChange={(e) => patchDay(r.studentId, d.date, { present: e.target.checked })} />
                                  </div>
                                </td>
                                <td className={cn('border-r border-b px-1 py-1.5 text-center', cellBorder)}>
                                  <select
                                    value={d.score ?? ''}
                                    disabled={locked}
                                    aria-label={`${r.name} · ${dmy(d.date)} · ${t('journal.score')}`}
                                    onChange={(e) => patchDay(r.studentId, d.date, { score: e.target.value === '' ? null : Number(e.target.value) })}
                                    className={cn(fieldBase, 'w-full max-w-14 cursor-pointer px-1 text-center font-semibold')}
                                  >
                                    <option value="">–</option>
                                    {Array.from({ length: w.maxDayScore }, (_, k) => w.maxDayScore - k).map((n) => (
                                      <option key={n} value={n}>{n}</option>
                                    ))}
                                  </select>
                                </td>
                              </React.Fragment>
                            );
                          })}
                          <td className={cn('border-r border-b px-1 py-1.5 text-center text-[13px] font-semibold text-slate-600 dark:text-slate-300', cellBorder)}>
                            {presentCount}/{r.days.length}
                          </td>
                          <td className={cn('border-r border-b px-1 py-1.5 text-center', cellBorder)}>
                            <input type="number" min={0} max={w.maxBonus} inputMode="numeric" placeholder="0"
                              aria-label={`${r.name} · ${t('journal.bonus')}`}
                              value={r.bonus ? r.bonus : ''}
                              onChange={(e) => patchRow(r.studentId, { bonus: Math.max(0, Math.min(w.maxBonus, Number(e.target.value) || 0)) })}
                              className={cn(fieldBase, 'w-full max-w-14 px-1 text-center')} />
                          </td>
                          <td className={cn('border-r border-b px-1 py-1.5 text-center', cellBorder)}>
                            <input type="number" min={0} max={w.maxExam} inputMode="numeric" placeholder={`/${w.maxExam}`}
                              aria-label={`${r.name} · ${t('journal.exam')}`}
                              value={r.exam ?? ''}
                              onChange={(e) => patchRow(r.studentId, { exam: e.target.value === '' ? null : Math.max(0, Math.min(w.maxExam, Number(e.target.value) || 0)) })}
                              className={cn(fieldBase, 'w-full max-w-14 px-1 text-center font-semibold')} />
                          </td>
                          <td className={cn('border-b px-1 py-1.5 text-center', cellBorder)}>
                            {total == null ? (
                              <span className="text-slate-400">–</span>
                            ) : (
                              <span className={cn('inline-flex min-w-9 justify-center rounded-full px-2 py-0.5 text-xs font-bold', totalTone(total))}>{total}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('journal.formula', { max: MAX_TOTAL })}</p>

            <Modal open={Boolean(comment)} onClose={() => setComment(null)} title={comment ? t('journal.dayComment', { name: comment.name, date: dmy(comment.date) }) : ''} maxWidth="sm">
              {comment && (
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    patchDay(comment.studentId, comment.date, { comment: comment.text.trim() || null });
                    setComment(null);
                  }}
                >
                  <FormTextarea id="journal-comment" label={t('journal.comment')} maxLength={1000} rows={4} autoFocus value={comment.text}
                    onChange={(e) => setComment({ ...comment, text: e.target.value })} />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setComment(null)}>{t('common.cancel')}</Button>
                    <Button type="submit">{t('common.save')}</Button>
                  </div>
                </form>
              )}
            </Modal>
          </div>
        );
      }}
    </AsyncView>
  );
};

/** Chart of the weekly totals of every student. */
const WeeklyChart: React.FC<{ groupId: string; version: number }> = ({ groupId, version }) => {
  const { t } = useLanguage();
  const state = useApi(() => teacherApi.journal(groupId), [groupId, version]);
  const series = useMemo<JournalSeries[]>(() => {
    const j = state.data;
    if (!j) return [];
    return j.students.map((s, i) => {
      const values: Record<number, number> = {};
      for (const e of j.entries) if (e.studentId === s.studentId) values[e.week] = e.score;
      return { key: s.studentId, name: s.name, color: SERIES_COLORS[i % SERIES_COLORS.length], values };
    });
  }, [state.data]);
  return (
    <AsyncView state={state}>
      {(j) => (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#232D52] dark:bg-[#141C36]">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">{t('journal.weeklyChart')}</h2>
          <JournalChart weeks={j.currentWeek} series={series} />
        </div>
      )}
    </AsyncView>
  );
};

/** Teacher: the class journal. Pick a group, mark the week day by day, see weekly totals. */
export const TeacherJournalPage: React.FC = () => {
  const { t } = useLanguage();
  const groups = useApi(() => teacherApi.groups());
  const [groupId, setGroupId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  return (
    <div className="space-y-6">
      <PageHeader title={t('journal.title')} description={t('journal.teacherSubtitle')} />
      <AsyncView state={groups}>
        {(list) => {
          if (list.length === 0) return <EmptyState icon={<BookMarked className="h-6 w-6" />} title={t('journal.noGroups')} />;
          const current = groupId ?? list[0].id;
          return (
            <div className="space-y-5">
              <div className="max-w-xs">
                <FormSelect id="journal-group" label={t('journal.group')} value={current} onChange={(e) => setGroupId(e.target.value)}>
                  {list.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </FormSelect>
              </div>
              <WeeklyChart key={`chart-${current}`} groupId={current} version={version} />
              <WeekGrid key={current} groupId={current} onSaved={() => setVersion((v) => v + 1)} />
            </div>
          );
        }}
      </AsyncView>
    </div>
  );
};
