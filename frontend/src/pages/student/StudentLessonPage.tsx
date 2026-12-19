import React, { useState } from 'react';
import { CheckCircle2, GraduationCap } from 'lucide-react';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { extractApiError } from '../../lib/axios';
import { useToast } from '../../context/ToastContext';
import type { Lesson } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentLessonPage: React.FC = () => {
  const { toast } = useToast();
  const state = useApi(() => studentApi.lessons());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const complete = async (lesson: Lesson) => {
    setSaving(true);
    try {
      const updated = await studentApi.completeLesson(lesson.id);
      state.setData((state.data ?? []).map((l) => (l.id === updated.id ? updated : l)));
      toast('Lesson marked as completed', 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Lessons" description="Lessons count as completed only when you mark them yourself." />
      <AsyncView state={state}>
        {(lessons) => {
          if (lessons.length === 0) {
            return (
              <EmptyState
                icon={<GraduationCap className="h-6 w-6" />}
                title="No data yet"
                description="There are no lessons in your courses yet."
              />
            );
          }
          const selected = lessons.find((l) => l.id === selectedId) ?? lessons[0];
          return (
            <div className="grid gap-6 lg:grid-cols-12">
              <Card padding="sm" className="space-y-1 lg:col-span-4">
                {lessons.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedId(l.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ${
                      l.id === selected.id ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{l.orderIndex}. {l.title}</span>
                      <span className="block truncate text-[11px] text-slate-500">{l.courseTitle}</span>
                    </span>
                    {l.isCompleted && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                  </button>
                ))}
              </Card>
              <Card padding="lg" className="space-y-4 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">{selected.courseTitle} · ~{selected.estimatedMinutes} min</p>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">{selected.title}</h2>
                  </div>
                  {selected.isCompleted ? <Badge variant="emerald">Completed</Badge> : <Badge>Not completed</Badge>}
                </div>
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">{selected.content}</div>
                {selected.videoUrl && (
                  <a href={selected.videoUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-indigo-600 hover:underline">
                    Open video
                  </a>
                )}
                {!selected.isCompleted && (
                  <Button isLoading={saving} onClick={() => void complete(selected)} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
                    Mark as completed
                  </Button>
                )}
              </Card>
            </div>
          );
        }}
      </AsyncView>
    </div>
  );
};
