import React from 'react';
import { BookOpen, CheckCircle2, Sparkles, Target, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { AttemptHistory } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader, ProgressBar } from '../../components/ui/PageParts';

export const StudentProgressPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => studentApi.progress());
  const columns: Column<AttemptHistory>[] = [
    { key: 'title', header: t('col.exercise'), render: (a) => <span className="font-medium">{a.exerciseTitle}</span> },
    { key: 'level', header: t('col.level'), render: (a) => <Badge variant="indigo">{a.cefrLevel}</Badge> },
    { key: 'score', header: t('col.score'), render: (a) => `${a.correctAnswers}/${a.totalQuestions} (${Math.round(a.scorePercent)}%)` },
    { key: 'status', header: t('col.result'), render: (a) => <Badge variant={a.isPassed ? 'emerald' : 'rose'}>{a.isPassed ? t('student.exercises.passed') : t('student.exercises.notPassed')}</Badge> },
    { key: 'date', header: t('col.date'), render: (a) => fmt.date(a.completedAt) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('student.progress.title')} description={t('student.progress.subtitle')} />
      <AsyncView state={state}>
        {(p) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title={t('stat.overallProgress')} value={`${p.progressPercent}%`} icon={<Target className="h-5 w-5" />} />
              <StatCard title={t('stat.lessonsDone')} value={`${p.completedLessons} / ${p.totalLessons}`} icon={<BookOpen className="h-5 w-5" />} accent="sky" />
              <StatCard title={t('stat.exercisesDone')} value={`${p.completedExercises} / ${p.totalExercises}`} icon={<Sparkles className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('stat.accuracy')} value={`${p.accuracyPercent}%`} subtitle={t('student.dashboard.accuracyHint', { correct: p.correctAnswers, total: p.totalAnswers })} icon={<CheckCircle2 className="h-5 w-5" />} accent="amber" />
            </div>
            <Card className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('student.progress.courses')}</h2>
              {p.courses.length === 0 && <p className="text-sm text-slate-500">{t('empty.courses.student.title')}</p>}
              {p.courses.map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-medium">{c.title} <span className="text-xs text-slate-500">({c.levelTag})</span></span>
                    <span className="text-xs text-slate-500">{c.completedLessons}/{c.totalLessons} · {c.progressPercent}%</span>
                  </div>
                  <ProgressBar percent={c.progressPercent} color={c.color} />
                </div>
              ))}
            </Card>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('student.progress.recent')}</h2>
              <DataTable
                data={p.recentAttempts}
                columns={columns}
                keyExtractor={(a) => a.id}
                empty={{ icon: <TrendingUp className="h-6 w-6" />, title: t('empty.attempts.title'), description: t('empty.attempts.desc') }}
              />
            </div>
          </>
        )}
      </AsyncView>
    </div>
  );
};
