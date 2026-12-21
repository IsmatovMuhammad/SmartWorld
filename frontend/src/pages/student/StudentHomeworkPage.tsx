import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PartyPopper, Send } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { studentApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { HomeworkRecord } from '../../types';
import { HomeworkTable } from '../../components/records/RecordTables';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, FormTextarea, PageHeader } from '../../components/ui/PageParts';

/** Student: see homework of own groups. Homework with levels opens its own page; the rest takes one written answer. */
export const StudentHomeworkPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => studentApi.homework());
  const [open, setOpen] = useState<HomeworkRecord | null>(null);
  const [answer, setAnswer] = useState('');
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);

  const show = (h: HomeworkRecord) => {
    setOpen(h);
    setAnswer(h.answerText ?? '');
  };

  const replace = (updated: HomeworkRecord) => {
    state.setData((state.data ?? []).map((h) => (h.id === updated.id ? updated : h)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!open) return;
    setSending(true);
    try {
      replace(await studentApi.submitHomework(open.id, answer));
      toast(t('homework.submitted'), 'success');
      setOpen(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSending(false);
    }
  };

  const graded = open?.status === 'Graded';

  return (
    <div className="space-y-6">
      <PageHeader title={t('student.homework.title')} description={t('student.homework.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <HomeworkTable
            data={list}
            studentView
            empty={{ icon: <PartyPopper className="h-6 w-6" />, title: t('empty.homework.student.title'), description: t('empty.homework.student.desc') }}
            actions={(h) => (
              (h.levelsTotal ?? 0) > 0 ? (
                <Button size="sm" variant={h.status === 'Graded' ? 'outline' : 'primary'} onClick={() => navigate(`/student/homework/${h.id}`)}>
                  {h.status === 'Graded' ? t('common.view') : h.levelsDone ? t('path.continue') : t('homework.answer')}
                </Button>
              ) : (
                <Button size="sm" variant={h.status === 'Assigned' || !h.status ? 'primary' : 'outline'} onClick={() => show(h)}>
                  {h.status === 'Graded' ? t('common.view') : h.status === 'Assigned' || !h.status ? t('homework.answer') : t('homework.changeAnswer')}
                </Button>
              )
            )}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open?.title ?? ''} description={open ? `${open.groupName} · ${t('col.due')}: ${fmt.dateTime(open.dueDate)}` : undefined} maxWidth="lg">
        {open && (
          <div className="space-y-4">
            {open.description && <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{open.description}</p>}

              <form onSubmit={submit} className="space-y-4">
                {graded ? (
                  <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
                    <p className="whitespace-pre-wrap">{open.answerText}</p>
                    <p className="font-semibold">{t('col.score')}: {open.score} / {open.maxScore}</p>
                    {open.teacherFeedback && <p className="text-indigo-600 dark:text-indigo-400">{open.teacherFeedback}</p>}
                  </div>
                ) : (
                  <>
                    {new Date(open.dueDate) < new Date() && <p className="text-xs font-medium text-amber-600">{t('homework.lateWarning')}</p>}
                    <FormTextarea id="hw-answer" label={t('homework.yourAnswer')} required maxLength={4000} rows={8} value={answer} onChange={(e) => setAnswer(e.target.value)} />
                  </>
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(null)}>{t('common.close')}</Button>
                  {!graded && (
                    <Button type="submit" isLoading={sending} leftIcon={<Send className="h-4 w-4" />} disabled={!answer.trim()}>
                      {t('homework.send')}
                    </Button>
                  )}
                </div>
              </form>
          </div>
        )}
      </Modal>
    </div>
  );
};
