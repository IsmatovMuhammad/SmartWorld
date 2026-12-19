import React from 'react';
import { CalendarCheck, Coins, Flame, GraduationCap, Sparkles, Target, Users, Wallet } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi, teacherApi } from '../../lib/api';
import { getInitials } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { StudentProfile } from '../../types';
import { Badge } from '../ui/Badge';
import { AsyncView, CourseBadge, ProgressBar } from '../ui/PageParts';
import { SidePanel } from '../ui/SidePanel';

interface Props {
  studentId: string | null;
  /** Which API to read from: a teacher only gets students of their own groups (enforced by the API). */
  viewer: 'Admin' | 'Teacher';
  onClose: () => void;
}

const Section: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <section className="space-y-3">
    <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
      {icon}
      {title}
    </h3>
    {children}
  </section>
);

const Stat: React.FC<{ label: string; value: React.ReactNode; icon: React.ReactNode }> = ({ label, value, icon }) => (
  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50">
    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
      {icon}
      {label}
    </div>
    <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{value}</p>
  </div>
);

const Muted: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-xs text-slate-500 dark:border-slate-800">{children}</p>
);

export const StudentProfilePanel: React.FC<Props> = ({ studentId, viewer, onClose }) => {
  const { t } = useLanguage();
  return (
    <SidePanel open={Boolean(studentId)} onClose={onClose} title={t('panel.title')}>
      {studentId && <PanelBody key={studentId} studentId={studentId} viewer={viewer} />}
    </SidePanel>
  );
};

const PanelBody: React.FC<{ studentId: string; viewer: 'Admin' | 'Teacher' }> = ({ studentId, viewer }) => {
  const state = useApi<StudentProfile>(
    () => (viewer === 'Admin' ? adminApi.student(studentId) : teacherApi.student(studentId)),
    [studentId, viewer],
  );
  return <AsyncView state={state}>{(p) => <ProfileContent profile={p} />}</AsyncView>;
};

const ProfileContent: React.FC<{ profile: StudentProfile }> = ({ profile }) => {
  const { t, fmt } = useLanguage();
  const p = profile.progress;
  const a = profile.attendance;
  const dash = t('common.dash');
  const pct = (n: number) => (a.total === 0 ? 0 : Math.round((n * 100) / a.total));

  return (
    <div className="space-y-7">
      {/* Identity */}
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white">
          {getInitials(profile.fullName)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-xl font-bold text-slate-900 dark:text-white">{profile.fullName}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge variant={profile.isActive ? 'emerald' : 'rose'}>
              {profile.isActive ? t('common.active') : t('common.inactive')}
            </Badge>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t('panel.joined', { date: fmt.date(profile.joinedAt) })}
            </span>
          </div>
        </div>
      </div>

      {/* Contact */}
      <Section title={t('panel.contact')} icon={<Users className="h-3.5 w-3.5" />}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">{t('field.Email')}</dt>
            <dd className="break-all font-medium text-slate-900 dark:text-white">{profile.email || dash}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">{t('field.PhoneNumber')}</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{profile.phoneNumber || dash}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">{t('field.ParentName')}</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{profile.parentName || dash}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">{t('field.ParentPhoneNumber')}</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{profile.parentPhoneNumber || dash}</dd>
          </div>
        </dl>
      </Section>

      {/* Groups, course, level */}
      <Section title={t('panel.groupsCourse')} icon={<GraduationCap className="h-3.5 w-3.5" />}>
        {profile.groups.length === 0 ? (
          <Muted>{t('panel.noGroups')}</Muted>
        ) : (
          <div className="space-y-2">
            {profile.groups.map((g) => (
              <div key={g.groupId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-white">{g.groupName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('panel.teacherLine', { teacher: g.teacherName, date: fmt.date(g.joinedAt) })}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <CourseBadge color={g.courseColor}>{g.courseTitle}</CourseBadge>
                  <Badge variant="indigo">{t('panel.level', { level: g.level })}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Learning statistics */}
      <Section title={t('panel.progress')} icon={<Target className="h-3.5 w-3.5" />}>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Stat label={t('stat.coins')} value={fmt.number(p.totalCoins)} icon={<Coins className="h-3.5 w-3.5" />} />
          <Stat label={t('stat.streak')} value={t('common.days', { n: p.currentStreak })} icon={<Flame className="h-3.5 w-3.5" />} />
          <Stat label={t('stat.overallProgress')} value={`${p.progressPercent}%`} icon={<Target className="h-3.5 w-3.5" />} />
          <Stat label={t('stat.lessonsDone')} value={`${p.completedLessons} / ${p.totalLessons}`} icon={<GraduationCap className="h-3.5 w-3.5" />} />
          <Stat label={t('stat.exercisesDone')} value={`${p.completedExercises} / ${p.totalExercises}`} icon={<Sparkles className="h-3.5 w-3.5" />} />
          <Stat label={t('stat.accuracy')} value={`${p.accuracyPercent}%`} icon={<Target className="h-3.5 w-3.5" />} />
        </div>
        {p.courses.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {p.courses.map((c) => (
              <div key={c.id} className="space-y-1">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">{c.title}</span>
                  <span className="shrink-0 text-slate-500">
                    {t('panel.courseLessons', { done: c.completedLessons, total: c.totalLessons, pct: c.progressPercent })}
                  </span>
                </div>
                <ProgressBar percent={c.progressPercent} color={c.color} />
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Recent exercise results */}
      <Section title={t('panel.recentResults')} icon={<Sparkles className="h-3.5 w-3.5" />}>
        {p.recentAttempts.length === 0 ? (
          <Muted>{t('panel.noResults')}</Muted>
        ) : (
          <div className="space-y-1.5">
            {p.recentAttempts.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                <span className="min-w-0 truncate">
                  <span className="font-medium text-slate-800 dark:text-slate-100">{r.exerciseTitle}</span>{' '}
                  <span className="text-slate-500">({r.cefrLevel})</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-slate-500">
                  {fmt.date(r.completedAt)}
                  <Badge variant={r.isPassed ? 'emerald' : 'rose'}>
                    {r.correctAnswers}/{r.totalQuestions} · {Math.round(r.scorePercent)}%
                  </Badge>
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Attendance summary */}
      <Section title={t('panel.attendance')} icon={<CalendarCheck className="h-3.5 w-3.5" />}>
        {a.total === 0 ? (
          <Muted>{t('panel.noAttendance')}</Muted>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat label={t('enum.attendance.Present')} value={`${a.present} (${pct(a.present)}%)`} icon={null} />
            <Stat label={t('enum.attendance.Absent')} value={`${a.absent} (${pct(a.absent)}%)`} icon={null} />
            <Stat label={t('enum.attendance.Late')} value={`${a.late} (${pct(a.late)}%)`} icon={null} />
            <Stat label={t('enum.attendance.Excused')} value={`${a.excused} (${pct(a.excused)}%)`} icon={null} />
          </div>
        )}
      </Section>

      {/* Monthly fees (admins only; the API sends null to teachers) */}
      {profile.debts != null && (
        <Section title={t('payments.tab.invoices')} icon={<Wallet className="h-3.5 w-3.5" />}>
          <p className="text-sm">
            {t('student.wallet.debt')}:{' '}
            <span className={(profile.totalDebt ?? 0) > 0 ? 'font-semibold text-rose-600' : 'font-semibold text-emerald-600'}>
              {fmt.currency(profile.totalDebt ?? 0)}
            </span>
          </p>
          {profile.debts.length === 0 ? (
            <Muted>{t('empty.myPayments.desc')}</Muted>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {profile.debts.map((d) => (
                <li key={d.paymentId} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800">
                  <span>{d.periodStart ? fmt.date(d.periodStart) : d.courseTitle} · {fmt.currency(d.totalCoursePrice)}</span>
                  <Badge variant={d.status === 'Paid' ? 'emerald' : d.status === 'Overdue' ? 'rose' : 'amber'}>
                    {d.remainingDebt > 0 ? fmt.currency(d.remainingDebt) : t('enum.paymentStatus.Paid')}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
    </div>
  );
};
