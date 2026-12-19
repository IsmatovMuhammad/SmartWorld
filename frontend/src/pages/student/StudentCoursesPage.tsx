import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { withAlpha } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { AsyncView, CourseBadge, PageHeader, ProgressBar } from '../../components/ui/PageParts';

export const StudentCoursesPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => studentApi.courses());

  return (
    <div className="space-y-6">
      <PageHeader title={t('student.courses.title')} description={t('student.courses.subtitle')} />
      <AsyncView state={state}>
        {(courses) =>
          courses.length === 0 ? (
            <EmptyState icon={<BookOpen className="h-6 w-6" />} title={t('empty.courses.student.title')} description={t('empty.courses.student.desc')} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {courses.map((c) => (
                <Card key={c.id} className="space-y-3 border-l-4" style={{ borderLeftColor: c.color, backgroundImage: `linear-gradient(135deg, ${withAlpha(c.color, 0.06)}, transparent 60%)` }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{c.title}</h2>
                      <p className="text-xs text-slate-500">{c.groupName} · {c.teacherName}</p>
                    </div>
                    <CourseBadge color={c.color}>{c.levelTag}</CourseBadge>
                  </div>
                  {c.description && <p className="text-sm text-slate-600 dark:text-slate-300">{c.description}</p>}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>{t('student.courses.lessonsDone', { done: c.completedLessons, total: c.totalLessons })}</span>
                      <span>{c.progressPercent}%</span>
                    </div>
                    <ProgressBar percent={c.progressPercent} color={c.color} />
                  </div>
                  <Link to="/student/lessons">
                    <Button size="sm" variant="outline">{t('student.courses.openLessons')}</Button>
                  </Link>
                </Card>
              ))}
            </div>
          )
        }
      </AsyncView>
    </div>
  );
};
