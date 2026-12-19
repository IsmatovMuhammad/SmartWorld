import React from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BookOpen, Calendar, CheckCircle2, ClipboardList, Coins, Flame, Sparkles, Target } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatDate } from '../../lib/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView } from '../../components/ui/PageParts';

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800">
    {text}
  </p>
);

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const state = useApi(() => studentApi.dashboard());

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Welcome, {user?.firstName}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Your real learning progress.</p>
        </div>
        <Link to="/student/exercises">
          <Button leftIcon={<Sparkles className="h-4 w-4" />}>Go to exercises</Button>
        </Link>
      </div>

      <AsyncView state={state}>
        {(d) => {
          const p = d.progress;
          const hasActivity = d.activity.some((a) => a.lessonsCompleted + a.exercisesSubmitted > 0);
          const last = p.recentAttempts[0];
          return (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard title="Total Coins" value={p.totalCoins} subtitle="+1 coin for each exercise passed for the first time" icon={<Coins className="h-5 w-5" />} accent="amber" />
                <StatCard title="Learning Streak" value={`${p.currentStreak} days`} subtitle={`Best streak: ${p.longestStreak} days`} icon={<Flame className="h-5 w-5" />} accent="rose" />
                <StatCard title="Overall Progress" value={`${p.progressPercent}%`} subtitle={`${p.completedLessons} of ${p.totalLessons} lessons · ${p.completedExercises} of ${p.totalExercises} exercises`} icon={<Target className="h-5 w-5" />} accent="indigo" />
                <StatCard title="Answer Accuracy" value={`${p.accuracyPercent}%`} subtitle={`${p.correctAnswers} correct of ${p.totalAnswers} answers`} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-8">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Activity (last 7 days)</h2>
                  <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">Lessons completed and exercises submitted per day</p>
                  {hasActivity ? (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={d.activity.map((a) => ({ ...a, day: a.date.slice(5) }))}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94a3b8" />
                          <Tooltip />
                          <Bar dataKey="lessonsCompleted" name="Lessons" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="exercisesSubmitted" name="Exercises" fill="#10b981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <Empty text="No activity yet. Complete a lesson or an exercise to see it here." />
                  )}
                </Card>

                <div className="space-y-6 lg:col-span-4">
                  <Card>
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Upcoming Classes</h2>
                      <Calendar className="h-4 w-4 text-slate-400" />
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {d.upcomingClasses.length === 0 && <Empty text="No data yet" />}
                      {d.upcomingClasses.map((s) => (
                        <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">{s.groupName}</p>
                            <p className="text-[11px] text-slate-500">{s.dayOfWeek} · {s.startTime}–{s.endTime}</p>
                          </div>
                          {s.room && <Badge variant="sky">{s.room}</Badge>}
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card>
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Pending Homework</h2>
                      <Badge variant="amber">{d.pendingHomework.length} due</Badge>
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {d.pendingHomework.length === 0 && <Empty text="No data yet" />}
                      {d.pendingHomework.map((hw) => (
                        <div key={hw.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">{hw.title}</p>
                            <ClipboardList className="h-4 w-4 shrink-0 text-amber-500" />
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">Due {formatDate(hw.dueDate)}</p>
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
                      {last ? `Last exercise: ${last.exerciseTitle}` : 'No exercises completed yet'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {last
                        ? `${last.correctAnswers} / ${last.totalQuestions} correct (${Math.round(last.scorePercent)}%) · ${formatDate(last.completedAt)}`
                        : 'Your results will appear here after you finish an exercise.'}
                    </p>
                  </div>
                  <Link to="/student/courses">
                    <Button variant="outline" size="sm" leftIcon={<BookOpen className="h-4 w-4" />}>
                      My courses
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
