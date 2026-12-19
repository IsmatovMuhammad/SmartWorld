import React, { useState } from 'react';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { teacherApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import { CEFR_LEVELS, type TeacherExercise, type TeacherQuestion } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, Checkbox, FormSelect, FormTextarea, PageHeader } from '../../components/ui/PageParts';

type ExerciseForm = { id?: string; title: string; cefrLevel: string; description: string; isPublished: boolean };
type QuestionForm = { exerciseId: string; id?: string; promptRu: string; promptTg: string; correctAnswer: string };

export const TeacherExercisesPage: React.FC = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => teacherApi.exercises());
  const [levelFilter, setLevelFilter] = useState<string>('All');
  const [exerciseForm, setExerciseForm] = useState<ExerciseForm | null>(null);
  const [questionForm, setQuestionForm] = useState<QuestionForm | null>(null);
  const [deleting, setDeleting] = useState<{ kind: 'exercise' | 'question'; id: string; label: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const newExercise = () => setExerciseForm({ title: '', cefrLevel: levelFilter === 'All' ? 'A1' : levelFilter, description: '', isPublished: true });

  const upsert = (ex: TeacherExercise) => {
    const list = state.data ?? [];
    state.setData(list.some((e) => e.id === ex.id) ? list.map((e) => (e.id === ex.id ? ex : e)) : [ex, ...list]);
  };

  const saveExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exerciseForm) return;
    setSaving(true);
    try {
      const payload = {
        title: exerciseForm.title,
        cefrLevel: exerciseForm.cefrLevel,
        description: exerciseForm.description || undefined,
        isPublished: exerciseForm.isPublished,
      };
      upsert(exerciseForm.id ? await teacherApi.updateExercise(exerciseForm.id, payload) : await teacherApi.createExercise(payload));
      toast(t('teacher.exercises.saved'), 'success');
      setExerciseForm(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionForm) return;
    setSaving(true);
    try {
      const payload = {
        promptRu: questionForm.promptRu || undefined,
        promptTg: questionForm.promptTg || undefined,
        correctAnswer: questionForm.correctAnswer,
      };
      upsert(questionForm.id ? await teacherApi.updateQuestion(questionForm.id, payload) : await teacherApi.addQuestion(questionForm.exerciseId, payload));
      toast(t('teacher.exercises.questionSaved'), 'success');
      setQuestionForm(questionForm.id ? null : { ...questionForm, promptRu: '', promptTg: '', correctAnswer: '' });
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      if (deleting.kind === 'exercise') {
        await teacherApi.deleteExercise(deleting.id);
        state.setData((state.data ?? []).filter((e) => e.id !== deleting.id));
      } else {
        upsert(await teacherApi.deleteQuestion(deleting.id));
      }
      toast(t('common.deleted'), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const editQuestion = (exerciseId: string, q: TeacherQuestion) =>
    setQuestionForm({ exerciseId, id: q.id, promptRu: q.promptRu ?? '', promptTg: q.promptTg ?? '', correctAnswer: q.correctAnswer });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('teacher.exercises.title')}
        description={t('teacher.exercises.subtitle')}
        actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={newExercise}>{t('teacher.exercises.new')}</Button>}
      />

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('col.level')}>
        {['All', ...CEFR_LEVELS].map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={levelFilter === l}
            onClick={() => setLevelFilter(l)}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold ${levelFilter === l ? 'bg-indigo-600 text-white' : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}
          >
            {l === 'All' ? t('common.all') : l}
          </button>
        ))}
      </div>

      <AsyncView state={state}>
        {(list) => {
          const filtered = levelFilter === 'All' ? list : list.filter((e) => e.cefrLevel === levelFilter);
          if (filtered.length === 0) {
            return (
              <EmptyState
                icon={<Sparkles className="h-6 w-6" />}
                title={levelFilter === 'All' ? t('empty.exercises.teacher.title') : t('empty.exercises.teacher.levelTitle', { level: levelFilter })}
                description={t('empty.exercises.teacher.desc')}
                actionLabel={t('teacher.exercises.new')}
                actionIcon={<Plus className="h-3.5 w-3.5" />}
                onAction={newExercise}
              />
            );
          }
          return (
            <div className="space-y-4">
              {filtered.map((ex) => (
                <Card key={ex.id} className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="indigo">{ex.cefrLevel}</Badge>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{ex.title}</h2>
                        {!ex.isPublished && <Badge variant="amber">{t('common.draft')}</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{t('teacher.exercises.meta', { questions: ex.questions.length, attempts: ex.attemptsCount })}</p>
                      {ex.description && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{ex.description}</p>}
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" leftIcon={<Pencil className="h-3.5 w-3.5" />}
                        onClick={() => setExerciseForm({ id: ex.id, title: ex.title, cefrLevel: ex.cefrLevel, description: ex.description ?? '', isPublished: ex.isPublished })}>
                        {t('common.edit')}
                      </Button>
                      <Button size="sm" variant="ghost" leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDeleting({ kind: 'exercise', id: ex.id, label: ex.title })}>
                        {t('common.delete')}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {ex.questions.length === 0 && <p className="text-xs text-slate-500">{t('teacher.exercises.noQuestions')}</p>}
                    {ex.questions.map((q, i) => (
                      <div key={q.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
                        <div className="min-w-0">
                          {q.promptRu && <p><span className="mr-1 text-[10px] font-bold text-slate-400">RU</span>{i + 1}. {q.promptRu}</p>}
                          {q.promptTg && <p><span className="mr-1 text-[10px] font-bold text-slate-400">TJ</span>{!q.promptRu && `${i + 1}. `}{q.promptTg}</p>}
                          <p className="text-xs text-emerald-600">{t('teacher.exercises.answer', { answer: q.correctAnswer })}</p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button size="sm" variant="ghost" aria-label={t('common.edit')} title={t('common.edit')} onClick={() => editQuestion(ex.id, q)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setDeleting({ kind: 'question', id: q.id, label: q.promptRu || q.promptTg || '' })}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button size="sm" variant="outline" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setQuestionForm({ exerciseId: ex.id, promptRu: '', promptTg: '', correctAnswer: '' })}>
                    {t('teacher.exercises.addQuestion')}
                  </Button>
                </Card>
              ))}
            </div>
          );
        }}
      </AsyncView>

      <Modal open={Boolean(exerciseForm)} onClose={() => setExerciseForm(null)} title={exerciseForm?.id ? t('teacher.exercises.edit') : t('teacher.exercises.new')}>
        {exerciseForm && (
          <form onSubmit={saveExercise} className="space-y-4">
            <Input id="ex-title" label={t('field.Title')} required value={exerciseForm.title} onChange={(e) => setExerciseForm({ ...exerciseForm, title: e.target.value })} />
            <FormSelect id="ex-level" label={t('col.level')} value={exerciseForm.cefrLevel} onChange={(e) => setExerciseForm({ ...exerciseForm, cefrLevel: e.target.value })}>
              {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </FormSelect>
            <FormTextarea id="ex-desc" label={t('form.descriptionOptional')} value={exerciseForm.description} onChange={(e) => setExerciseForm({ ...exerciseForm, description: e.target.value })} />
            <Checkbox label={t('teacher.exercises.publishedHint')} checked={exerciseForm.isPublished} onChange={(v) => setExerciseForm({ ...exerciseForm, isPublished: v })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setExerciseForm(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(questionForm)} onClose={() => setQuestionForm(null)} title={questionForm?.id ? t('teacher.exercises.editQuestion') : t('teacher.exercises.addQuestion')}>
        {questionForm && (
          <form onSubmit={saveQuestion} className="space-y-4">
            <Input id="q-ru" label={t('teacher.exercises.promptRu')} placeholder="Например: Как по-английски «яблоко»?" value={questionForm.promptRu} onChange={(e) => setQuestionForm({ ...questionForm, promptRu: e.target.value })} />
            <Input id="q-tg" label={t('teacher.exercises.promptTg')} placeholder="Масалан: «Себ» бо забони англисӣ чӣ мешавад?" value={questionForm.promptTg} onChange={(e) => setQuestionForm({ ...questionForm, promptTg: e.target.value })} />
            <Input
              id="q-answer"
              label={t('teacher.exercises.correctAnswer')}
              required
              placeholder="apple"
              hint={t('teacher.exercises.answerHint')}
              value={questionForm.correctAnswer}
              onChange={(e) => setQuestionForm({ ...questionForm, correctAnswer: e.target.value })}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setQuestionForm(null)}>{t('common.close')}</Button>
              <Button type="submit" isLoading={saving} disabled={!questionForm.promptRu.trim() && !questionForm.promptTg.trim()}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting?.kind === 'exercise' ? t('teacher.exercises.deleteExercise') : t('teacher.exercises.deleteQuestion')}
        message={t('teacher.exercises.deleteConfirm', { label: deleting?.label ?? '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
