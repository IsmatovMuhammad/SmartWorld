import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ClipboardList, Lock, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { studentApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { cn } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { HomeworkLevel, HomeworkRecord } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { AsyncView } from '../../components/ui/PageParts';

/** Student: do a homework level by level, one question at a time, like an exercise. */
export const StudentHomeworkRunPage: React.FC = () => {
  const { homeworkId } = useParams();
  const { t } = useLanguage();
  const state = useApi(() => studentApi.homework(), [homeworkId]);
  return (
    <div className="space-y-6">
      <Link to="/student/homework" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline dark:text-[#B9B2FF]">
        <ArrowLeft className="h-4 w-4" /> {t('homework.backToList')}
      </Link>
      <AsyncView state={state}>
        {(list) => {
          const hw = list.find((h) => h.id === homeworkId);
          if (!hw || !(hw.levels ?? []).length)
            return <EmptyState icon={<ClipboardList className="h-6 w-6" />} title={t('homework.notFound')} />;
          return <HomeworkRun homework={hw} onChange={(u) => state.setData(list.map((h) => (h.id === u.id ? u : h)))} />;
        }}
      </AsyncView>
    </div>
  );
};

const HomeworkRun: React.FC<{ homework: HomeworkRecord; onChange: (h: HomeworkRecord) => void }> = ({ homework, onChange }) => {
  const { t, fmt } = useLanguage();
  const levels = homework.levels ?? [];
  const firstOpen = levels.find((l) => !l.completed && !l.locked) ?? levels[levels.length - 1];
  const [selected, setSelected] = useState(firstOpen.id);
  const level = levels.find((l) => l.id === selected) ?? firstOpen;
  const done = homework.levelsDone ?? 0;
  const total = homework.levelsTotal ?? levels.length;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge variant="indigo">{t('homework.levelsDone', { done, total })}</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{homework.title}</h1>
          <p className="text-xs text-slate-500">{homework.groupName} · {t('col.due')}: {fmt.dateTime(homework.dueDate)}</p>
          {homework.description && <p className="mt-2 max-w-2xl whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{homework.description}</p>}
        </div>
        {homework.score != null && (
          <Badge variant={homework.status === 'Graded' ? 'emerald' : 'amber'}>{t('col.score')}: {homework.score} / {homework.maxScore}</Badge>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {levels.map((l, i) => (
          <button
            key={l.id}
            type="button"
            disabled={l.locked}
            onClick={() => setSelected(l.id)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed',
              l.id === level.id
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-[#7C6CFF] dark:bg-[#2A2370] dark:text-[#C9C3FF]'
                : l.completed
                  ? 'border-transparent bg-emerald-50 text-emerald-700 dark:bg-[#1A3A2E] dark:text-[#4FD1A5]'
                  : l.locked
                    ? 'border-transparent bg-slate-100 text-slate-400 dark:bg-[#1A2142] dark:text-[#5E6789]'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-[#232D52] dark:bg-[#141C36] dark:text-slate-200',
            )}
          >
            {l.completed ? <CheckCircle2 className="h-4 w-4" /> : l.locked ? <Lock className="h-3.5 w-3.5" /> : null}
            {t('homework.levelN', { n: i + 1 })}
          </button>
        ))}
      </div>

      {level.completed ? (
        <LevelResult key={level.id} level={level} index={levels.indexOf(level)} levels={levels} onNext={setSelected} />
      ) : level.locked ? (
        <Card padding="lg" className="mx-auto max-w-3xl text-center text-sm text-slate-500">
          <Lock className="mx-auto mb-2 h-6 w-6" />
          {t('homework.levelLocked')}
        </Card>
      ) : (
        <LevelSession key={level.id} homework={homework} level={level} index={levels.indexOf(level)} onDone={onChange} />
      )}
    </>
  );
};

const LevelSession: React.FC<{ homework: HomeworkRecord; level: HomeworkLevel; index: number; onDone: (h: HomeworkRecord) => void }> = ({
  homework,
  level,
  index: levelIndex,
  onDone,
}) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { refreshProfile } = useAuth();
  const questions = level.questions;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const current = questions[index];
  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length;
  const allAnswered = answeredCount === questions.length;

  const submit = async () => {
    setSubmitting(true);
    try {
      const updated = await studentApi.submitHomeworkLevel(homework.id, level.id, answers);
      toast(t('homework.levelSaved'), 'success');
      void refreshProfile();
      onDone(updated);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#232D52]">
        <motion.div
          className="h-full rounded-full bg-indigo-600 dark:bg-[#7C6CFF]"
          initial={{ width: 0 }}
          animate={{ width: `${(answeredCount / questions.length) * 100}%` }}
          transition={{ duration: 0.25 }}
        />
      </div>

      <Card padding="lg" className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-semibold">{t('homework.levelN', { n: levelIndex + 1 })}: {level.title}</span>
          <span>{t('student.exercises.questionOf', { n: index + 1, total: questions.length })}</span>
        </div>
        <p className="text-lg font-semibold whitespace-pre-wrap text-slate-900 dark:text-white">{current.prompt}</p>
        <input
          key={current.id}
          type="text"
          autoFocus
          maxLength={500}
          value={answers[current.id] ?? ''}
          onChange={(e) => setAnswers((prev) => ({ ...prev, [current.id]: e.target.value }))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (index + 1 < questions.length) setIndex(index + 1);
            else if (allAnswered && !submitting) void submit();
          }}
          placeholder={t('student.exercises.answerPlaceholder')}
          aria-label={t('student.exercises.answerPlaceholder')}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-[#232D52] dark:bg-[#1A2142] dark:text-slate-100"
        />
        <div className="flex flex-wrap justify-between gap-3">
          <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>{t('common.previous')}</Button>
          {index + 1 < questions.length ? (
            <Button onClick={() => setIndex(index + 1)}>{t('common.next')}</Button>
          ) : (
            <Button isLoading={submitting} disabled={!allAnswered} onClick={() => void submit()}>
              {allAnswered ? t('homework.finishLevel') : t('student.exercises.answerAll', { done: answeredCount, total: questions.length })}
            </Button>
          )}
        </div>
      </Card>
    </>
  );
};

const LevelResult: React.FC<{ level: HomeworkLevel; index: number; levels: HomeworkLevel[]; onNext: (id: string) => void }> = ({ level, index, levels, onNext }) => {
  const { t } = useLanguage();
  const next = levels[index + 1];
  const correct = level.correct ?? 0;
  const pct = Math.round((correct / Math.max(1, level.questionsCount)) * 100);
  return (
    <Card padding="lg" className="mx-auto max-w-3xl space-y-5">
      <div className="text-center">
        <p className="text-xs font-semibold text-slate-500 uppercase">{t('homework.levelN', { n: index + 1 })}: {level.title}</p>
        <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{t('student.exercises.result', { pct })}</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{t('student.exercises.correctOf', { correct, total: level.questionsCount })}</p>
      </div>
      <div className="space-y-2">
        {level.questions.map((q, i) => (
          <div key={q.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 text-sm dark:border-[#232D52]">
            <div className="min-w-0">
              <p className="font-medium text-slate-900 dark:text-white">{i + 1}. {q.prompt}</p>
              {q.isCorrect != null && (
              <p className="text-xs text-slate-500">
                {t('student.exercises.yourAnswer')} <strong>{q.given || t('common.dash')}</strong>
                {!q.isCorrect && q.correctAnswer && <> · {t('student.exercises.correctAnswer')} <strong className="text-emerald-600">{q.correctAnswer}</strong></>}
              </p>
              )}
            </div>
            {q.isCorrect == null ? null : q.isCorrect ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
            ) : (
              <XCircle className="h-5 w-5 shrink-0 text-rose-500" />
            )}
          </div>
        ))}
      </div>
      <div className="flex justify-center gap-3">
        {next && !next.locked ? (
          <Button onClick={() => onNext(next.id)}>{t('homework.nextLevel')}</Button>
        ) : !next ? (
          <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{t('homework.allDone')}</p>
        ) : null}
      </div>
    </Card>
  );
};
