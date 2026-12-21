import React, { useState } from 'react';
import { FileCheck2, Pencil, Plus, Trash2, Trophy } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { teacherApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { fromDateTimeLocal, toDateTimeLocal } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { ExamPayload, ExamRecord, ExamResults } from '../../types';
import { ExamsTable } from '../../components/records/RecordTables';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, FormSelect, FormTextarea, PageHeader } from '../../components/ui/PageParts';

const EXAM_TYPES = ['Midterm', 'Final', 'Placement', 'Practice'] as const;

type Form = ExamPayload & { id?: string; whenLocal: string };
type ResultsForm = { exam: ExamResults; maxScore: string; rows: Record<string, { score: string; remarks: string }> };

/** Teacher: plan exams for own groups and enter the results. */
export const TeacherExamsPage: React.FC = () => {
  const { t, tx } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => teacherApi.exams());
  const groups = useApi(() => teacherApi.groups());

  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<ExamRecord | null>(null);
  const [results, setResults] = useState<ResultsForm | null>(null);
  const [resultsSaving, setResultsSaving] = useState(false);

  const newForm = (): Form => {
    const when = new Date();
    when.setDate(when.getDate() + 7);
    when.setHours(10, 0, 0, 0);
    return {
      groupId: groups.data?.[0]?.id ?? '', title: '', description: '', type: 'Midterm',
      durationMinutes: 60, passingScorePercent: 60, scheduledAt: '', whenLocal: toDateTimeLocal(when.toISOString()),
    };
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const { id, whenLocal, ...rest } = form;
      const payload: ExamPayload = { ...rest, scheduledAt: fromDateTimeLocal(whenLocal) };
      const list = state.data ?? [];
      if (id) {
        const x = await teacherApi.updateExam(id, payload);
        state.setData(list.map((y) => (y.id === x.id ? x : y)));
      } else {
        state.setData([await teacherApi.createExam(payload), ...list]);
      }
      toast(t('exams.saved'), 'success');
      setForm(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await teacherApi.deleteExam(deleting.id);
      state.setData((state.data ?? []).filter((x) => x.id !== deleting.id));
      toast(t('exams.deleted'), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const openResults = async (exam: ExamRecord) => {
    try {
      const r = await teacherApi.examResults(exam.id);
      const max = r.students.find((s) => s.maxScore != null)?.maxScore ?? 100;
      setResults({
        exam: r,
        maxScore: String(max),
        rows: Object.fromEntries(r.students.map((s) => [s.studentId, { score: s.score != null ? String(s.score) : '', remarks: s.remarks ?? '' }])),
      });
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const saveResults = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!results) return;
    setResultsSaving(true);
    try {
      const saved = await teacherApi.saveExamResults(results.exam.examId, {
        maxScore: Number(results.maxScore),
        results: results.exam.students.map((s) => {
          const row = results.rows[s.studentId];
          return { studentId: s.studentId, score: row.score === '' ? null : Number(row.score), remarks: row.remarks || null };
        }),
      });
      const count = saved.students.filter((s) => s.score != null).length;
      state.setData((state.data ?? []).map((x) => (x.id === saved.examId ? { ...x, resultsCount: count } : x)));
      toast(t('exams.resultsSaved'), 'success');
      setResults(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setResultsSaving(false);
    }
  };

  const percentOf = (score: string, max: string) => {
    const s = Number(score);
    const m = Number(max);
    return score !== '' && m > 0 ? Math.round((s / m) * 100) : null;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('teacher.exams.title')}
        description={t('teacher.exams.subtitleManage')}
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} disabled={(groups.data ?? []).length === 0} onClick={() => setForm(newForm())}>
            {t('exams.new')}
          </Button>
        }
      />
      <AsyncView state={state}>
        {(list) => (
          <ExamsTable
            data={list}
            empty={{ icon: <FileCheck2 className="h-6 w-6" />, title: t('empty.exams.teacher.title'), description: t('empty.exams.teacher.desc') }}
            actions={(x) => (
              <div className="flex gap-1">
                <Button size="sm" variant="outline" leftIcon={<Trophy className="h-3.5 w-3.5" />} disabled={!x.groupId} onClick={() => void openResults(x)}>
                  {t('exams.results')}
                </Button>
                <Button size="sm" variant="ghost" aria-label={t('common.edit')} title={t('common.edit')}
                  onClick={() => setForm({
                    id: x.id, groupId: x.groupId ?? '', title: x.title, description: x.description ?? '', type: x.type,
                    durationMinutes: x.durationMinutes, passingScorePercent: x.passingScorePercent, scheduledAt: x.scheduledAt,
                    whenLocal: toDateTimeLocal(x.scheduledAt),
                  })}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setDeleting(x)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? t('exams.edit') : t('exams.new')}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormSelect id="exam-group" label={t('col.group')} required value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
                {(groups.data ?? []).map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </FormSelect>
              <FormSelect id="exam-type" label={t('col.type')} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {EXAM_TYPES.map((x) => (
                  <option key={x} value={x}>{tx(`enum.exam.${x}`)}</option>
                ))}
              </FormSelect>
            </div>
            <Input id="exam-title" label={t('field.Title')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <FormTextarea id="exam-desc" label={t('field.Description')} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Input id="exam-when" label={t('col.scheduled')} type="datetime-local" required value={form.whenLocal} onChange={(e) => setForm({ ...form, whenLocal: e.target.value })} />
              <Input id="exam-duration" label={t('field.DurationMinutes')} type="number" min={5} max={600} required value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} />
              <Input id="exam-pass" label={t('field.PassingScorePercent')} type="number" min={1} max={100} required value={form.passingScorePercent}
                onChange={(e) => setForm({ ...form, passingScorePercent: Number(e.target.value) })} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(results)} onClose={() => setResults(null)} title={results ? t('exams.resultsOf', { title: results.exam.title }) : ''} maxWidth="xl">
        {results && (
          <form onSubmit={saveResults} className="space-y-4">
            <div className="flex flex-wrap items-end gap-4">
              <div className="w-40">
                <Input id="exam-max" label={t('field.MaxScore')} type="number" min={1} max={1000} required value={results.maxScore}
                  onChange={(e) => setResults({ ...results, maxScore: e.target.value })} />
              </div>
              <p className="pb-2 text-sm text-slate-500">{t('exams.passMark', { n: results.exam.passingScorePercent })}</p>
            </div>
            {results.exam.students.length === 0 && <p className="text-sm text-slate-500">{t('attendance.noStudents')}</p>}
            <ul className="divide-y divide-slate-100 dark:divide-[#232D52]">
              {results.exam.students.map((s) => {
                const row = results.rows[s.studentId];
                const pct = percentOf(row.score, results.maxScore);
                const setRow = (patch: Partial<typeof row>) => setResults({ ...results, rows: { ...results.rows, [s.studentId]: { ...row, ...patch } } });
                return (
                  <li key={s.studentId} className="flex flex-wrap items-center gap-3 py-2.5">
                    <span className="min-w-40 flex-1 font-medium text-slate-900 dark:text-white">{s.studentName}</span>
                    <input
                      aria-label={t('col.score')}
                      type="number"
                      min={0}
                      max={Number(results.maxScore) || undefined}
                      step="0.5"
                      value={row.score}
                      onChange={(e) => setRow({ score: e.target.value })}
                      className="h-9 w-24 rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100"
                    />
                    <span className="w-16 text-sm">
                      {pct != null && <Badge variant={pct >= results.exam.passingScorePercent ? 'emerald' : 'rose'}>{pct}%</Badge>}
                    </span>
                    <input
                      aria-label={t('exams.remarks')}
                      placeholder={t('exams.remarks')}
                      maxLength={2000}
                      value={row.remarks}
                      onChange={(e) => setRow({ remarks: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm sm:w-56 dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100"
                    />
                  </li>
                );
              })}
            </ul>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResults(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={resultsSaving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={t('exams.deleteTitle')}
        message={t('exams.deleteConfirm', { title: deleting?.title ?? '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
