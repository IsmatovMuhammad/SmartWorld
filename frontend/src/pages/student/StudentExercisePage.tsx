import React, { useEffect, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Coins, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { extractApiError } from '../../lib/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useExerciseGuard } from '../../context/ExerciseGuardContext';
import { useLanguage } from '../../context/LanguageContext';
import type { ExerciseResult, StudentExercise } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentExercisePage: React.FC = () => {
  const { exerciseId } = useParams();
  return exerciseId ? <ExerciseRunner key={exerciseId} exerciseId={exerciseId} /> : <ExerciseList />;
};

const ExerciseList: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => studentApi.exercises());
  return (
    <div className="space-y-6">
      <PageHeader
        title={t('student.exercises.title')}
        description={t('student.exercises.subtitle')}
      />
      <AsyncView state={state}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title={t('empty.exercises.student.title')}
              description={t('empty.exercises.student.desc')}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {list.map((e) => (
                <Card key={e.id} className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{e.title}</h2>
                      <Badge variant="indigo">{e.cefrLevel}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{t('student.exercises.byTeacher', { teacher: e.teacherName, n: e.questionsCount })}</p>
                    {e.description && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{e.description}</p>}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {e.isCompleted ? <Badge variant="emerald">{t('student.exercises.completed')}</Badge> : <Badge>{t('student.exercises.notCompleted')}</Badge>}
                      {e.bestScorePercent != null && <Badge variant="sky">{t('student.exercises.best', { pct: Math.round(e.bestScorePercent) })}</Badge>}
                    </div>
                    <Link to={`/student/exercises/${e.id}`}>
                      <Button size="sm">{e.attemptsCount > 0 ? t('common.tryAgain') : t('student.exercises.start')}</Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )
        }
      </AsyncView>
    </div>
  );
};

const ExerciseRunner: React.FC<{ exerciseId: string }> = ({ exerciseId }) => {
  const { t } = useLanguage();
  const state = useApi(() => studentApi.exercise(exerciseId), [exerciseId]);
  return (
    <div className="space-y-6">
      <Link to="/student/exercises" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> {t('student.exercises.all')}
      </Link>
      <AsyncView state={state}>{(exercise) => <ExerciseSession exercise={exercise} />}</AsyncView>
    </div>
  );
};

const ExerciseSession: React.FC<{ exercise: StudentExercise }> = ({ exercise }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { refreshProfile } = useAuth();
  const navigate = useNavigate();
  const guard = useExerciseGuard();
  const questions = exercise.questions;

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ExerciseResult | null>(null);

  const inProgress = result === null && questions.length > 0;

  // The leave guard is active only while this exercise is in progress.
  useEffect(() => {
    guard.setActive(inProgress);
    return () => guard.setActive(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inProgress]);

  // Back button and in-app navigation (sidebar, links) while in progress.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    guard.isActiveRef.current && currentLocation.pathname !== nextLocation.pathname,
  );

  if (questions.length === 0) {
    return <EmptyState icon={<Sparkles className="h-6 w-6" />} title={t('empty.exerciseQuestions.title')} description={t('empty.exerciseQuestions.desc')} />;
  }

  const current = questions[index];
  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length;
  const allAnswered = answeredCount === questions.length;

  const submit = async () => {
    setSubmitting(true);
    try {
      const res = await studentApi.submitExercise(
        exercise.id,
        questions.map((q) => ({ questionId: q.id, answer: answers[q.id] ?? '' })),
      );
      guard.setActive(false);
      setResult(res);
      void refreshProfile();
      if (res.coinsAwarded > 0) toast(t('student.exercises.passedToast', { n: res.coinsAwarded }), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const restart = () => {
    setAnswers({});
    setIndex(0);
    setResult(null);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="indigo">{t('student.exercises.levelQuestions', { level: exercise.cefrLevel, n: questions.length })}</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{exercise.title}</h1>
          <p className="text-xs text-slate-500">{t('student.exercises.passHint', { teacher: exercise.teacherName, pct: exercise.passThresholdPercent })}</p>
        </div>
        <Badge variant={exercise.isCompleted ? 'emerald' : 'amber'}>
          <Coins className="h-3.5 w-3.5" />
          {exercise.isCompleted ? t('student.exercises.alreadyPassed') : t('student.exercises.earnCoin')}
        </Badge>
      </div>

      {result ? (
        <Card padding="lg" className="mx-auto max-w-3xl space-y-5">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('student.exercises.result', { pct: Math.round(result.scorePercent) })}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t('student.exercises.correctOf', { correct: result.correctAnswers, total: result.totalQuestions })}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge variant={result.isPassed ? 'emerald' : 'rose'}>{result.isPassed ? t('student.exercises.passed') : t('student.exercises.notPassed')}</Badge>
              <Badge variant="amber"><Coins className="h-3.5 w-3.5" /> {t('student.exercises.coinsResult', { n: result.coinsAwarded, total: result.totalCoins })}</Badge>
            </div>
          </div>
          <div className="space-y-2">
            {questions.map((q, i) => {
              const r = result.answers.find((a) => a.questionId === q.id);
              return (
                <div key={q.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white">{i + 1}. {q.promptRu || q.promptTg}</p>
                    <p className="text-xs text-slate-500">
                      {t('student.exercises.yourAnswer')} <strong>{r?.givenAnswer || t('common.dash')}</strong>
                      {!r?.isCorrect && <> · {t('student.exercises.correctAnswer')} <strong className="text-emerald-600">{r?.correctAnswer}</strong></>}
                    </p>
                  </div>
                  {r?.isCorrect ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" /> : <XCircle className="h-5 w-5 shrink-0 text-rose-500" />}
                </div>
              );
            })}
          </div>
          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={restart} leftIcon={<RotateCcw className="h-4 w-4" />}>{t('common.tryAgain')}</Button>
            <Button onClick={() => navigate('/student/exercises')}>{t('student.exercises.back')}</Button>
          </div>
        </Card>
      ) : (
        <>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <motion.div
              className="h-full rounded-full bg-indigo-600"
              animate={{ width: `${(answeredCount / questions.length) * 100}%` }}
              transition={{ duration: 0.25 }}
            />
          </div>

          <Card padding="lg" className="mx-auto max-w-3xl space-y-5">
            <p className="text-xs text-slate-500">{t('student.exercises.questionOf', { n: index + 1, total: questions.length })}</p>
            <div className="space-y-2">
              {current.promptRu && (
                <p className="text-lg font-semibold text-slate-900 dark:text-white">
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800">RU</span>
                  {current.promptRu}
                </p>
              )}
              {current.promptTg && (
                <p className="text-lg font-semibold text-slate-900 dark:text-white">
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800">TJ</span>
                  {current.promptTg}
                </p>
              )}
            </div>
            <input
              type="text"
              autoFocus
              value={answers[current.id] ?? ''}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [current.id]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && index + 1 < questions.length) setIndex(index + 1);
              }}
              placeholder={t('student.exercises.answerPlaceholder')}
              aria-label={t('student.exercises.answerPlaceholder')}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="flex flex-wrap justify-between gap-3">
              <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>{t('common.previous')}</Button>
              {index + 1 < questions.length ? (
                <Button onClick={() => setIndex(index + 1)}>{t('common.next')}</Button>
              ) : (
                <Button isLoading={submitting} disabled={!allAnswered} onClick={() => void submit()}>
                  {allAnswered ? t('student.exercises.finish') : t('student.exercises.answerAll', { done: answeredCount, total: questions.length })}
                </Button>
              )}
            </div>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title={t('guard.title')}
        message={t('guard.message')}
        confirmLabel={t('guard.leave')}
        cancelLabel={t('guard.stay')}
        onCancel={() => blocker.reset?.()}
        onConfirm={() => {
          guard.setActive(false);
          blocker.proceed?.();
        }}
      />
    </>
  );
};
