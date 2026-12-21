import React, { useState } from 'react';
import { Check, ClipboardList, ListChecks, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { teacherApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { fromDateTimeLocal, toDateTimeLocal } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { HomeworkLevelInput, HomeworkPayload, HomeworkRecord, HomeworkSubmission, HomeworkSubmissions } from '../../types';
import { HomeworkTable } from '../../components/records/RecordTables';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, FormSelect, FormTextarea, PageHeader } from '../../components/ui/PageParts';

type Form = Omit<HomeworkPayload, 'levels'> & { id?: string; dueLocal: string; levels: HomeworkLevelInput[] };

/** Teacher: give homework to a group, then read and grade the answers. */
export const TeacherHomeworkPage: React.FC = () => {
  const { t, tx, fmt } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => teacherApi.homework());
  const groups = useApi(() => teacherApi.groups());

  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<HomeworkRecord | null>(null);
  const [subs, setSubs] = useState<HomeworkSubmissions | null>(null);
  const [grading, setGrading] = useState<{ row: HomeworkSubmission; score: string; feedback: string } | null>(null);
  const [gradeSaving, setGradeSaving] = useState(false);

  const newForm = (): Form => {
    const due = new Date();
    due.setDate(due.getDate() + 7);
    due.setHours(18, 0, 0, 0);
    return { groupId: groups.data?.[0]?.id ?? '', title: '', description: '', dueDate: '', dueLocal: toDateTimeLocal(due.toISOString()), maxScore: 100, levels: [] };
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const { id, dueLocal, ...rest } = form;
      const payload: HomeworkPayload = { ...rest, dueDate: fromDateTimeLocal(dueLocal) };
      const list = state.data ?? [];
      if (id) {
        const h = await teacherApi.updateHomework(id, payload);
        state.setData(list.map((x) => (x.id === h.id ? h : x)));
      } else {
        state.setData([await teacherApi.createHomework(payload), ...list]);
      }
      toast(t('homework.saved'), 'success');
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
      await teacherApi.deleteHomework(deleting.id);
      state.setData((state.data ?? []).filter((h) => h.id !== deleting.id));
      toast(t('homework.deleted'), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const openSubmissions = async (h: HomeworkRecord) => {
    try {
      setSubs(await teacherApi.homeworkSubmissions(h.id));
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const saveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grading?.row.id || !subs) return;
    setGradeSaving(true);
    try {
      const updated = await teacherApi.gradeSubmission(grading.row.id, Number(grading.score), grading.feedback || undefined);
      setSubs({ ...subs, students: subs.students.map((s) => (s.studentId === updated.studentId ? updated : s)) });
      toast(t('homework.graded'), 'success');
      setGrading(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setGradeSaving(false);
    }
  };

  const noGroups = (groups.data ?? []).length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('teacher.homework.title')}
        description={t('teacher.homework.subtitleManage')}
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} disabled={noGroups} onClick={() => setForm(newForm())}>
            {t('homework.new')}
          </Button>
        }
      />
      <AsyncView state={state}>
        {(list) => (
          <HomeworkTable
            data={list}
            empty={{ icon: <ClipboardList className="h-6 w-6" />, title: t('empty.homework.teacher.title'), description: t('empty.homework.teacher.desc') }}
            actions={(h) => (
              <div className="flex gap-1">
                <Button size="sm" variant="outline" leftIcon={<ListChecks className="h-3.5 w-3.5" />} onClick={() => void openSubmissions(h)}>
                  {t('homework.answers')}
                </Button>
                <Button size="sm" variant="ghost" aria-label={t('common.edit')} title={t('common.edit')}
                  onClick={() => setForm({ id: h.id, groupId: h.groupId, title: h.title, description: h.description, dueDate: h.dueDate, dueLocal: toDateTimeLocal(h.dueDate), maxScore: h.maxScore,
                    levels: (h.levels ?? []).map((l) => ({ id: l.id, title: l.title, questions: l.questions.map((q) => ({ id: q.id, prompt: q.prompt, correctAnswer: q.correctAnswer ?? '' })) })) })}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setDeleting(h)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? t('homework.edit') : t('homework.new')}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <FormSelect id="hw-group" label={t('col.group')} required value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>
              {(groups.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </FormSelect>
            <Input id="hw-title" label={t('field.Title')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <FormTextarea id="hw-desc" label={t('field.Description')} maxLength={4000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="hw-due" label={t('field.DueDate')} type="datetime-local" required value={form.dueLocal} onChange={(e) => setForm({ ...form, dueLocal: e.target.value })} />
              <Input id="hw-max" label={t('field.MaxScore')} type="number" min={1} max={1000} required value={form.maxScore}
                onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })} />
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{t('homework.levels')}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t('homework.levelsHint')}</p>
              </div>
              {form.levels.map((lv, li) => {
                const setLevel = (patch: Partial<HomeworkLevelInput>) =>
                  setForm({ ...form, levels: form.levels.map((x, j) => (j === li ? { ...x, ...patch } : x)) });
                return (
                  <div key={lv.id ?? `level-${li}`} className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-[#232D52]">
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <Input id={`hw-l-${li}`} label={`${t('homework.levelN', { n: li + 1 })} — ${t('homework.levelTitle')}`} required maxLength={200} value={lv.title}
                          onChange={(e) => setLevel({ title: e.target.value })} />
                      </div>
                      <Button type="button" size="sm" variant="ghost" aria-label={t('homework.removeLevel')} title={t('homework.removeLevel')}
                        onClick={() => setForm({ ...form, levels: form.levels.filter((_, j) => j !== li) })}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {lv.questions.map((q, qi) => (
                      <div key={q.id ?? `q-${qi}`} className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-[#1A2142]/50">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-500 uppercase">{t('homework.questionN', { n: qi + 1 })}</span>
                          <Button type="button" size="sm" variant="ghost" aria-label={t('homework.removeQuestion')} title={t('homework.removeQuestion')}
                            onClick={() => setLevel({ questions: lv.questions.filter((_, j) => j !== qi) })}>
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <Input id={`hw-q-${li}-${qi}`} label={t('homework.questionPrompt')} required maxLength={1000} value={q.prompt}
                          onChange={(e) => setLevel({ questions: lv.questions.map((x, j) => (j === qi ? { ...x, prompt: e.target.value } : x)) })} />
                        <Input id={`hw-a-${li}-${qi}`} label={t('homework.correctAnswer')} required maxLength={500} value={q.correctAnswer}
                          onChange={(e) => setLevel({ questions: lv.questions.map((x, j) => (j === qi ? { ...x, correctAnswer: e.target.value } : x)) })} />
                      </div>
                    ))}
                    <Button type="button" size="sm" variant="outline" leftIcon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => setLevel({ questions: [...lv.questions, { prompt: '', correctAnswer: '' }] })}>
                      {t('homework.addQuestion')}
                    </Button>
                  </div>
                );
              })}
              <Button type="button" size="sm" variant="outline" leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setForm({ ...form, levels: [...form.levels, { title: '', questions: [{ prompt: '', correctAnswer: '' }] }] })}>
                {t('homework.addLevel')}
              </Button>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(subs)} onClose={() => setSubs(null)} title={subs ? t('homework.answersOf', { title: subs.title }) : ''} maxWidth="xl">
        {subs && (
          <div className="space-y-3">
            {subs.students.length === 0 && <p className="text-sm text-slate-500">{t('attendance.noStudents')}</p>}
            {subs.students.map((s) => (
              <div key={s.studentId} className="rounded-xl border border-slate-200 p-3 dark:border-[#232D52]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900 dark:text-white">{s.studentName}</span>
                    <Badge variant={s.status === 'Graded' ? 'emerald' : s.status === 'Assigned' ? 'neutral' : s.status === 'Late' ? 'rose' : 'amber'}>
                      {tx(`enum.homework.${s.status}`)}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    {s.score != null && <span className="font-semibold">{s.score} / {subs.maxScore}</span>}
                    {s.id && (
                      <Button size="sm" onClick={() => setGrading({ row: s, score: s.score != null ? String(s.score) : '', feedback: s.teacherFeedback ?? '' })}>
                        {s.score != null ? t('homework.regrade') : t('homework.grade')}
                      </Button>
                    )}
                  </div>
                </div>
                {(s.levelsTotal ?? 0) > 0 ? (
                  <div className="mt-2 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{t('homework.levelsDone', { done: s.levelsDone ?? 0, total: s.levelsTotal ?? 0 })}</span>
                      <span>{t('homework.correctOf', { correct: s.correctAnswers ?? 0, total: s.totalQuestions ?? 0 })}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#232D52]">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.round(((s.levelsDone ?? 0) / (s.levelsTotal || 1)) * 100)}%` }} />
                    </div>
                    {(s.levels ?? []).map((lv, i) => (
                      <details key={lv.levelId} className="rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-[#1A2142]/50">
                        <summary className="flex cursor-pointer items-center justify-between gap-2">
                          <span className="font-medium text-slate-800 dark:text-slate-100">{i + 1}. {lv.title}</span>
                          {lv.completed ? (
                            <Badge variant={lv.correct === lv.total ? 'emerald' : 'amber'}>{lv.correct} / {lv.total}</Badge>
                          ) : (
                            <span className="text-xs text-slate-400">{t('homework.notStarted')}</span>
                          )}
                        </summary>
                        {lv.completed && (
                          <ul className="mt-2 space-y-1.5">
                            {lv.items.map((it, k) => (
                              <li key={k} className="flex items-start gap-2">
                                {it.isCorrect ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />}
                                <span className="text-slate-700 dark:text-slate-300">
                                  {it.prompt} — <b>{it.given || t('homework.noAnswer')}</b>
                                  {!it.isCorrect && <span className="text-slate-500"> ({it.correctAnswer})</span>}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </details>
                    ))}
                  </div>
                ) : (
                  s.answerText && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{s.answerText}</p>
                )}
                {s.submittedAt && <p className="mt-1 text-xs text-slate-500">{t('homework.submittedAt', { date: fmt.dateTime(s.submittedAt) })}</p>}
                {s.teacherFeedback && <p className="mt-1 text-xs text-indigo-600 dark:text-indigo-400">{s.teacherFeedback}</p>}
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(grading)} onClose={() => setGrading(null)} title={grading ? t('homework.gradeOf', { name: grading.row.studentName }) : ''} maxWidth="sm">
        {grading && subs && (
          <form onSubmit={saveGrade} className="space-y-4">
            <Input id="grade-score" label={t('homework.scoreOf', { max: subs.maxScore })} type="number" min={0} max={subs.maxScore} required
              value={grading.score} onChange={(e) => setGrading({ ...grading, score: e.target.value })} />
            <FormTextarea id="grade-feedback" label={t('homework.feedback')} maxLength={2000} value={grading.feedback}
              onChange={(e) => setGrading({ ...grading, feedback: e.target.value })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setGrading(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={gradeSaving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={t('homework.deleteTitle')}
        message={t('homework.deleteConfirm', { title: deleting?.title ?? '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
