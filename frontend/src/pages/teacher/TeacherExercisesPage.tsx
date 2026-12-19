import React, { useState } from 'react';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { extractApiError } from '../../lib/axios';
import { useToast } from '../../context/ToastContext';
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
  const { toast } = useToast();
  const state = useApi(() => teacherApi.exercises());
  const [levelFilter, setLevelFilter] = useState<string>('All');
  const [exerciseForm, setExerciseForm] = useState<ExerciseForm | null>(null);
  const [questionForm, setQuestionForm] = useState<QuestionForm | null>(null);
  const [deleting, setDeleting] = useState<{ kind: 'exercise' | 'question'; id: string; label: string } | null>(null);
  const [saving, setSaving] = useState(false);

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
      toast('Exercise saved', 'success');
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
      upsert(
        questionForm.id
          ? await teacherApi.updateQuestion(questionForm.id, payload)
          : await teacherApi.addQuestion(questionForm.exerciseId, payload),
      );
      toast('Question saved', 'success');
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
      toast('Deleted', 'info');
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
        title="Exercises & Questions"
        description="Create exercises by level. Write the question in Russian and/or Tajik; the student types the English answer (no answer options)."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setExerciseForm({ title: '', cefrLevel: 'A1', description: '', isPublished: true })}>
            New exercise
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {['All', ...CEFR_LEVELS].map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLevelFilter(l)}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold ${levelFilter === l ? 'bg-indigo-600 text-white' : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}
          >
            {l}
          </button>
        ))}
      </div>

      <AsyncView state={state}>
        {(list) => {
          const filtered = levelFilter === 'All' ? list : list.filter((e) => e.cefrLevel === levelFilter);
          if (filtered.length === 0) {
            return <EmptyState icon={<Sparkles className="h-6 w-6" />} title="No data yet" description="You have not created any exercises for this level." />;
          }
          return (
            <div className="space-y-4">
              {filtered.map((ex) => (
                <Card key={ex.id} className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="indigo">{ex.cefrLevel}</Badge>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{ex.title}</h2>
                        {!ex.isPublished && <Badge variant="amber">Draft</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{ex.questions.length} questions · {ex.attemptsCount} attempts</p>
                      {ex.description && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{ex.description}</p>}
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" leftIcon={<Pencil className="h-3.5 w-3.5" />}
                        onClick={() => setExerciseForm({ id: ex.id, title: ex.title, cefrLevel: ex.cefrLevel, description: ex.description ?? '', isPublished: ex.isPublished })}>
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => setDeleting({ kind: 'exercise', id: ex.id, label: ex.title })}>
                        Delete
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {ex.questions.length === 0 && <p className="text-xs text-slate-500">No questions yet. Students only see exercises that have questions.</p>}
                    {ex.questions.map((q, i) => (
                      <div key={q.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
                        <div className="min-w-0">
                          {q.promptRu && <p><span className="mr-1 text-[10px] font-bold text-slate-400">RU</span>{i + 1}. {q.promptRu}</p>}
                          {q.promptTg && <p><span className="mr-1 text-[10px] font-bold text-slate-400">TJ</span>{!q.promptRu && `${i + 1}. `}{q.promptTg}</p>}
                          <p className="text-xs text-emerald-600">Answer: {q.correctAnswer}</p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button size="sm" variant="ghost" onClick={() => editQuestion(ex.id, q)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="ghost" onClick={() => setDeleting({ kind: 'question', id: q.id, label: q.promptRu || q.promptTg || '' })}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button size="sm" variant="outline" leftIcon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => setQuestionForm({ exerciseId: ex.id, promptRu: '', promptTg: '', correctAnswer: '' })}>
                    Add question
                  </Button>
                </Card>
              ))}
            </div>
          );
        }}
      </AsyncView>

      <Modal open={Boolean(exerciseForm)} onClose={() => setExerciseForm(null)} title={exerciseForm?.id ? 'Edit exercise' : 'New exercise'}>
        {exerciseForm && (
          <form onSubmit={saveExercise} className="space-y-4">
            <Input label="Title" required value={exerciseForm.title} onChange={(e) => setExerciseForm({ ...exerciseForm, title: e.target.value })} />
            <FormSelect label="Level" value={exerciseForm.cefrLevel} onChange={(e) => setExerciseForm({ ...exerciseForm, cefrLevel: e.target.value })}>
              {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </FormSelect>
            <FormTextarea label="Description (optional)" value={exerciseForm.description} onChange={(e) => setExerciseForm({ ...exerciseForm, description: e.target.value })} />
            <Checkbox label="Published (visible to students of my groups at this level)" checked={exerciseForm.isPublished} onChange={(v) => setExerciseForm({ ...exerciseForm, isPublished: v })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setExerciseForm(null)}>Cancel</Button>
              <Button type="submit" isLoading={saving}>Save</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(questionForm)} onClose={() => setQuestionForm(null)} title={questionForm?.id ? 'Edit question' : 'Add question'}>
        {questionForm && (
          <form onSubmit={saveQuestion} className="space-y-4">
            <Input label="Question (Russian)" placeholder="Например: Как по-английски «яблоко»?" value={questionForm.promptRu} onChange={(e) => setQuestionForm({ ...questionForm, promptRu: e.target.value })} />
            <Input label="Question (Tajik)" placeholder="Масалан: «Себ» бо забони англисӣ чӣ мешавад?" value={questionForm.promptTg} onChange={(e) => setQuestionForm({ ...questionForm, promptTg: e.target.value })} />
            <Input
              label="Correct answer (English)"
              required
              placeholder="apple"
              hint="Not case-sensitive. Separate several accepted answers with ';'"
              value={questionForm.correctAnswer}
              onChange={(e) => setQuestionForm({ ...questionForm, correctAnswer: e.target.value })}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setQuestionForm(null)}>Close</Button>
              <Button type="submit" isLoading={saving} disabled={!questionForm.promptRu.trim() && !questionForm.promptTg.trim()}>Save</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting?.kind === 'exercise' ? 'Delete exercise' : 'Delete question'}
        message={`Delete "${deleting?.label ?? ''}"? Students' attempts for it will be deleted too.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
