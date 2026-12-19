import React from 'react';
import { BookOpen, CheckCircle2, Sparkles, Target } from 'lucide-react';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatDate } from '../../lib/format';
import type { AttemptHistory } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader, ProgressBar } from '../../components/ui/PageParts';

const attemptColumns: Column<AttemptHistory>[] = [
  { key: 'title', header: 'Exercise', render: (a) => <span className="font-medium">{a.exerciseTitle}</span> },
  { key: 'level', header: 'Level', render: (a) => <Badge variant="indigo">{a.cefrLevel}</Badge> },
  { key: 'score', header: 'Score', render: (a) => `${a.correctAnswers}/${a.totalQuestions} (${Math.round(a.scorePercent)}%)` },
  { key: 'status', header: 'Result', render: (a) => <Badge variant={a.isPassed ? 'emerald' : 'rose'}>{a.isPassed ? 'Passed' : 'Not passed'}</Badge> },
  { key: 'date', header: 'Date', render: (a) => formatDate(a.completedAt) },
];

export const StudentProgressPage: React.FC = () => {
  const state = useApi(() => studentApi.progress());
  return (
    <div className="space-y-6">
      <PageHeader title="Learning Progress" description="Only lessons you completed and exercises you passed are counted." />
      <AsyncView state={state}>
        {(p) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title="Overall Progress" value={`${p.progressPercent}%`} icon={<Target className="h-5 w-5" />} />
              <StatCard title="Completed Lessons" value={`${p.completedLessons} / ${p.totalLessons}`} icon={<BookOpen className="h-5 w-5" />} accent="sky" />
              <StatCard title="Completed Exercises" value={`${p.completedExercises} / ${p.totalExercises}`} icon={<Sparkles className="h-5 w-5" />} accent="emerald" />
              <StatCard title="Accuracy" value={`${p.accuracyPercent}%`} subtitle={`${p.correctAnswers} of ${p.totalAnswers} answers`} icon={<CheckCircle2 className="h-5 w-5" />} accent="amber" />
            </div>
            <Card className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Courses</h2>
              {p.courses.length === 0 && <p className="text-sm text-slate-500">No data yet</p>}
              {p.courses.map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{c.title} <span className="text-xs text-slate-500">({c.levelTag})</span></span>
                    <span className="text-xs text-slate-500">{c.completedLessons}/{c.totalLessons} · {c.progressPercent}%</span>
                  </div>
                  <ProgressBar percent={c.progressPercent} />
                </div>
              ))}
            </Card>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Recent exercise attempts</h2>
              <DataTable data={p.recentAttempts} columns={attemptColumns} keyExtractor={(a) => a.id} emptyTitle="No data yet" emptyDescription="You have not finished any exercise yet." />
            </div>
          </>
        )}
      </AsyncView>
    </div>
  );
};
