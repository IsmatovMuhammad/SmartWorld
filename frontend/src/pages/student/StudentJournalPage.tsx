import React, { useMemo, useState } from 'react';
import { BookMarked } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { glassSurface } from '../../lib/glass';
import { cn } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { StudentJournalGroup } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { JournalChart, WeekAccordion, type JournalSeries } from '../../components/journal/JournalChart';

const scoreVariant = (n: number) => (n >= 80 ? 'emerald' : n >= 60 ? 'amber' : 'rose');

const GroupJournal: React.FC<{ group: StudentJournalGroup }> = ({ group }) => {
  const { t } = useLanguage();
  const [openWeek, setOpenWeek] = useState<number | null>(null);

  const series = useMemo<JournalSeries[]>(() => {
    const mine: Record<number, number> = {};
    const avg: Record<number, number> = {};
    for (const w of group.weeks) {
      if (w.score != null) mine[w.week] = w.score;
      if (w.groupAverage != null) avg[w.week] = w.groupAverage;
    }
    return [
      { key: 'me', name: t('journal.me'), color: '#FF4757', values: mine },
      { key: 'avg', name: t('journal.groupAverage'), color: '#5B7FA6', values: avg, dashed: true },
    ];
  }, [group, t]);

  const weeksDesc = [...group.weeks].sort((a, b) => b.week - a.week);

  return (
    <div className="space-y-4">
      <div className={cn('rounded-2xl p-5', glassSurface)}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{group.groupName}</h2>
          <span className="text-sm text-slate-500 dark:text-slate-400">{t('journal.teacherLine', { name: group.teacherName })}</span>
        </div>
        <JournalChart weeks={group.currentWeek} series={series} />
      </div>

      {weeksDesc.map((w) => (
        <WeekAccordion
          key={w.week}
          className={glassSurface}
          title={t('journal.week', { n: w.week })}
          aside={w.score != null ? <Badge variant={scoreVariant(w.score)}>{w.score}</Badge> : <span className="text-sm text-slate-400">{t('journal.noMark')}</span>}
          open={openWeek === w.week}
          onToggle={() => setOpenWeek(openWeek === w.week ? null : w.week)}
        >
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {(w.days ?? []).map((d) => (
                <div key={d.date} className="rounded-xl border border-slate-200 p-3 dark:border-[#232D52]">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{d.date.split('-').reverse().join('.')}</p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className={cn('text-xs font-medium', d.present ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400')}>
                      {d.present ? t('journal.present') : d.score != null || d.comment ? t('journal.absent') : '—'}
                    </span>
                    <span className="text-lg font-bold text-slate-900 dark:text-white">{d.score ?? '–'}</span>
                  </div>
                  {d.comment && <p className="mt-1.5 text-xs whitespace-pre-wrap text-indigo-600 dark:text-[#B9B2FF]">{d.comment}</p>}
                </div>
              ))}
            </div>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{t('journal.bonus')}</dt>
                <dd className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">{w.bonus || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{t('journal.exam')}</dt>
                <dd className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">{w.exam ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{t('journal.total')}</dt>
                <dd className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">{w.score ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{t('journal.groupAverage')}</dt>
                <dd className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">{w.groupAverage ?? '—'}</dd>
              </div>
            </dl>
          </div>
        </WeekAccordion>
      ))}
    </div>
  );
};

/** Student: weekly marks from the teacher, as a chart and a list of weeks. */
export const StudentJournalPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => studentApi.journal());
  return (
    <div className="space-y-6">
      <PageHeader title={t('journal.title')} description={t('journal.subtitle')} />
      <AsyncView state={state}>
        {(j) =>
          j.groups.length === 0 ? (
            <EmptyState icon={<BookMarked className="h-6 w-6" />} title={t('journal.noGroup.title')} description={t('journal.noGroup.desc')} />
          ) : (
            <div className="space-y-8">
              {j.groups.map((g) => (
                <GroupJournal key={g.groupId} group={g} />
              ))}
            </div>
          )
        }
      </AsyncView>
    </div>
  );
};
