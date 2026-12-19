import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, ChevronRight, FolderKanban, Users } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { teacherApi } from '../../lib/api';
import { withAlpha } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { Group } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { AsyncView, CourseBadge, PageHeader } from '../../components/ui/PageParts';

/** Compact list: one card per group, no student lists. Clicking a card opens the group details page. */
export const TeacherGroupsPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => teacherApi.groups());

  return (
    <div className="space-y-6">
      <PageHeader title={t('teacher.groups.title')} description={t('teacher.groups.subtitle')} />
      <AsyncView state={state}>
        {(groups) =>
          groups.length === 0 ? (
            <EmptyState icon={<FolderKanban className="h-6 w-6" />} title={t('empty.groups.teacher.title')} description={t('empty.groups.teacher.desc')} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {groups.map((g) => (
                <GroupCard key={g.id} group={g} />
              ))}
            </div>
          )
        }
      </AsyncView>
    </div>
  );
};

const GroupCard: React.FC<{ group: Group }> = ({ group: g }) => {
  const { t, fmt } = useLanguage();
  const navigate = useNavigate();
  const open = () => navigate(`/teacher/groups/${g.id}`);
  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={g.name}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className="group cursor-pointer space-y-3 border-t-4 transition hover:shadow-md focus:ring-2 focus:ring-indigo-500/40 focus:outline-none"
      style={{ borderTopColor: g.courseColor, backgroundImage: `linear-gradient(180deg, ${withAlpha(g.courseColor, 0.05)}, transparent 55%)` }}
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 truncate text-base font-semibold text-slate-900 dark:text-white">{g.name}</h2>
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5" />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <CourseBadge color={g.courseColor}>{g.courseTitle}</CourseBadge>
        <Badge variant="indigo">{g.levelName}</Badge>
        {!g.isActive && <Badge variant="rose">{t('common.inactive')}</Badge>}
      </div>
      <dl className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <Users className="h-3.5 w-3.5 text-slate-400" />
          <dt className="sr-only">{t('col.students')}</dt>
          <dd>{t('teacher.groups.studentsCount', { n: g.studentsCount, max: g.maxCapacity })}</dd>
        </div>
        <div className="flex items-start gap-2">
          <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <dt className="sr-only">{t('col.schedule')}</dt>
          <dd>
            {g.schedule.length === 0
              ? t('teacher.groups.noSchedule')
              : g.schedule.map((s) => `${fmt.dayOfWeek(s.dayOfWeek)} ${s.startTime}–${s.endTime}`).join(' · ')}
          </dd>
        </div>
        <div className="text-slate-500">{t('teacher.groups.teacherLine', { teacher: g.teacherName })}</div>
      </dl>
    </Card>
  );
};
