import React from 'react';
import type { StudentProfile } from '../../types';
import { formatDate } from '../../lib/format';
import { Badge } from '../ui/Badge';

const Stat: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
    <p className="text-xs text-slate-500">{label}</p>
    <p className="text-base font-bold">{value}</p>
  </div>
);

export const StudentProfileView: React.FC<{ profile: StudentProfile }> = ({ profile }) => {
  const p = profile.progress;
  return (
    <div className="space-y-4 text-sm">
      <div className="grid gap-1 text-xs text-slate-600 dark:text-slate-300">
        <p>Email: {profile.email}</p>
        <p>Phone: {profile.phoneNumber || '—'}</p>
        <p>Groups: {profile.groups.length ? profile.groups.join(', ') : '—'}</p>
        <p>Account: <Badge variant={profile.isActive ? 'emerald' : 'rose'}>{profile.isActive ? 'Active' : 'Inactive'}</Badge></p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Progress" value={`${p.progressPercent}%`} />
        <Stat label="Coins" value={p.totalCoins} />
        <Stat label="Streak" value={`${p.currentStreak} d`} />
        <Stat label="Accuracy" value={`${p.accuracyPercent}%`} />
        <Stat label="Lessons" value={`${p.completedLessons}/${p.totalLessons}`} />
        <Stat label="Exercises" value={`${p.completedExercises}/${p.totalExercises}`} />
        <Stat label="Answers" value={`${p.correctAnswers}/${p.totalAnswers}`} />
        <Stat label="Best streak" value={`${p.longestStreak} d`} />
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">Recent attempts</p>
        {p.recentAttempts.length === 0 ? (
          <p className="text-xs text-slate-500">No data yet</p>
        ) : (
          <div className="space-y-1.5">
            {p.recentAttempts.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                <span>{a.exerciseTitle} ({a.cefrLevel})</span>
                <span className="flex items-center gap-2">
                  {formatDate(a.completedAt)}
                  <Badge variant={a.isPassed ? 'emerald' : 'rose'}>{Math.round(a.scorePercent)}%</Badge>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
