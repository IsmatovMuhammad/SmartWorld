import React from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, BookOpen, Calendar, CheckCircle2, ClipboardList, Coins, Flame, PartyPopper, Sparkles, Target } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView } from '../../components/ui/PageParts';

const SmallEmpty: React.FC<{ icon: React.ReactNode; text: string }> = ({ icon, text }) => (
  <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800">
    <span className="text-slate-400">{icon}</span>
    {text}
  </div>
);

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t, fmt } = useLanguage();
  const state = useApi(() => studentApi.dashboard());

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('student.dashboard.welcome', { name: user?.firstName ?? '' })}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('student.dashboard.subtitle')}</p>
        </div>
        <Link to="/student/exercises">
          <Button leftIcon={<Sparkles className="h-4 w-4" />}>{t('student.dashboard.goExercises')}</Button>
        </Link>
      </div>

      <AsyncView state={state}>
        {(d) => {
          const p = d.progress;
          const hasActivity = d.activity.some((a) => a.lessonsCompleted + a.exercisesSubmitted > 0);
          const last = p.recentAttempts[0];
          const chartData = d.activity.map((a) => ({ ...a, day: fmt.weekdayShort(a.date) }));
          return (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard title={t('stat.coins')} value={fmt.number(p.totalCoins)} subtitle={t('student.dashboard.coinsHint')} icon={<Coins className="h-5 w-5" />} accent="amber" />
                <StatCard title={t('stat.streak')} value={t('common.days', { n: p.currentStreak })} subtitle={t('student.dashboard.bestStreak', { n: p.longestStreak })} icon={<Flame className="h-5 w-5" />} accent="rose" />
                <StatCard
                  title={t('stat.overallProgress')}
                  value={`${p.progressPercent}%`}
                  subtitle={t('student.dashboard.progressHint', { lessons: p.completedLessons, totalLessons: p.totalLessons, exercises: p.completedExercises, totalExercises: p.totalExercises })}
                  icon={<Target className="h-5 w-5" />}
                  accent="indigo"
                />
                <StatCard title={t('stat.accuracy')} value={`${p.accuracyPercent}%`} subtitle={t('student.dashboard.accuracyHint', { correct: p.correctAnswers, total: p.totalAnswers })} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-8">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('student.dashboard.activityTitle')}</h2>
                  <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">{t('student.dashboard.activitySubtitle')}</p>
                  {hasActivity ? (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94a3b8" />
                          <Tooltip />
                          <Bar dataKey="lessonsCompleted" name={t('chart.lessons')} fill="#4f46e5" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="exercisesSubmitted" name={t('chart.exercises')} fill="#10b981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <SmallEmpty icon={<Activity className="h-5 w-5" />} text={t('empty.activity')} />
                  )}
                </Card>

                <div className="space-y-6 lg:col-span-4">
                  <Card>
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('student.dashboard.upcoming')}</h2>
                      <Calendar className="h-4 w-4 text-slate-400" />
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {d.upcomingClasses.length === 0 && <SmallEmpty icon={<Calendar className="h-5 w-5" />} text={t('empty.upcomingClasses')} />}
                      {d.upcomingClasses.map((s) => (
                        <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">{s.groupName}</p>
                            <p className="text-[11px] text-slate-500">{fmt.dayOfWeek(s.dayOfWeek)} · {s.startTime}–{s.endTime}</p>
                          </div>
                          {s.room && <Badge variant="sky">{s.room}</Badge>}
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card>
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('student.dashboard.pendingHomework')}</h2>
                      <Badge variant="amber">{t('student.dashboard.due', { n: d.pendingHomework.length })}</Badge>
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {d.pendingHomework.length === 0 && <SmallEmpty icon={<PartyPopper className="h-5 w-5" />} text={t('empty.homework.student.title')} />}
                      {d.pendingHomework.map((hw) => (
                        <div key={hw.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">{hw.title}</p>
                            <ClipboardList className="h-4 w-4 shrink-0 text-amber-500" />
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">{t('student.dashboard.dueOn', { date: fmt.date(hw.dueDate) })}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </div>

              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {last ? t('student.dashboard.lastExercise', { title: last.exerciseTitle }) : t('student.dashboard.noExercisesYet')}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {last
                        ? t('student.dashboard.lastResult', { correct: last.correctAnswers, total: last.totalQuestions, pct: Math.round(last.scorePercent), date: fmt.date(last.completedAt) })
                        : t('student.dashboard.resultsHint')}
                    </p>
                  </div>
                  <Link to="/student/courses">
                    <Button variant="outline" size="sm" leftIcon={<BookOpen className="h-4 w-4" />}>
                      {t('student.dashboard.myCourses')}
                    </Button>
                  </Link>
                </div>
              </Card>
            </>
          );
        }}
      </AsyncView>
    </div>
  );
};
