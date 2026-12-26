import React from 'react';
import { BookOpen, Flame, Sparkles, Target, Users, Wallet } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { getInitials } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { StudentProfile } from '../../types';
import { Badge } from '../ui/Badge';
import { AsyncView } from '../ui/PageParts';
import { SidePanel } from '../ui/SidePanel';

interface Props {
  studentId: string | null;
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
  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-[#232D52] dark:bg-[#0F1530]/50">
    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
      {icon}
      {label}
    </div>
    <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{value}</p>
  </div>
);

const Muted: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-xs text-slate-500 dark:border-[#232D52]">{children}</p>
);

export const StudentProfilePanel: React.FC<Props> = ({ studentId, onClose }) => {
  const { t } = useLanguage();
  return (
    <SidePanel open={Boolean(studentId)} onClose={onClose} title={t('panel.title')}>
      {studentId && <PanelBody key={studentId} studentId={studentId} />}
    </SidePanel>
  );
};

const PanelBody: React.FC<{ studentId: string }> = ({ studentId }) => {
  const state = useApi<StudentProfile>(() => adminApi.student(studentId), [studentId]);
  return <AsyncView state={state}>{(p) => <ProfileContent profile={p} />}</AsyncView>;
};

const ProfileContent: React.FC<{ profile: StudentProfile }> = ({ profile }) => {
  const { t, fmt } = useLanguage();
  const p = profile.progress;
  const dash = t('common.dash');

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
            <dt className="text-xs text-slate-500 dark:text-slate-400">{t('field.FatherPhone')}</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{profile.parentPhoneNumber || dash}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">{t('field.MotherPhone')}</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{profile.motherPhoneNumber || dash}</dd>
          </div>
        </dl>
      </Section>

      {/* The money and the courses the student has opened */}
      <Section title={t('panel.courses')} icon={<BookOpen className="h-3.5 w-3.5" />}>
        <Stat label={t('panel.balance')} value={fmt.currency(profile.somoniBalance)} icon={<Wallet className="h-3.5 w-3.5" />} />
        {profile.courses.length === 0 ? (
          <Muted>{t('panel.noCourses')}</Muted>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {profile.courses.map((c) => (
              <li key={c.courseId} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 dark:border-[#232D52]">
                <span className="min-w-0 truncate font-medium text-slate-800 dark:text-slate-100">{c.title}</span>
                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{t('lessonCourses.progress', { done: c.completedLessons, total: c.lessonCount })}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Learning statistics */}
      <Section title={t('panel.english')} icon={<Target className="h-3.5 w-3.5" />}>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Stat label={t('stat.streak')} value={t('common.days', { n: p.currentStreak })} icon={<Flame className="h-3.5 w-3.5" />} />
          <Stat label={t('stat.overallProgress')} value={`${p.progressPercent}%`} icon={<Target className="h-3.5 w-3.5" />} />
          <Stat label={t('stat.levelsDone')} value={`${p.completedLevels} / ${p.totalLevels}`} icon={<Sparkles className="h-3.5 w-3.5" />} />
          <Stat label={t('stat.accuracy')} value={`${p.accuracyPercent}%`} icon={<Target className="h-3.5 w-3.5" />} />
        </div>
      </Section>

      {/* Recent learning-path lessons */}
      <Section title={t('panel.recentLessons')} icon={<Sparkles className="h-3.5 w-3.5" />}>
        {p.recentAttempts.length === 0 ? (
          <Muted>{t('panel.noResults')}</Muted>
        ) : (
          <div className="space-y-1.5">
            {p.recentAttempts.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-[#232D52]">
                <span className="min-w-0 truncate">
                  <span className="font-medium text-slate-800 dark:text-slate-100">{r.title}</span>{' '}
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

      {/* Invoices of the former monthly billing */}
      {profile.debts != null && profile.debts.length > 0 && (
        <Section title={t('payments.tab.invoices')} icon={<Wallet className="h-3.5 w-3.5" />}>
          <p className="text-sm">
            {t('student.wallet.debt')}:{' '}
            <span className={(profile.totalDebt ?? 0) > 0 ? 'font-semibold text-rose-600' : 'font-semibold text-emerald-600'}>
              {fmt.currency(profile.totalDebt ?? 0)}
            </span>
          </p>
            <ul className="space-y-1.5 text-sm">
              {profile.debts.map((d) => (
                <li key={d.paymentId} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 dark:border-[#232D52]">
                  <span>{fmt.date(d.periodStart ?? d.dueDate)} · {fmt.currency(d.totalCoursePrice)}</span>
                  <Badge variant={d.status === 'Paid' ? 'emerald' : d.status === 'Overdue' ? 'rose' : 'amber'}>
                    {d.remainingDebt > 0 ? fmt.currency(d.remainingDebt) : t('enum.paymentStatus.Paid')}
                  </Badge>
                </li>
              ))}
            </ul>
        </Section>
      )}
    </div>
  );
};
