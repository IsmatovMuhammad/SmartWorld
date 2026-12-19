import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarClock,
  CheckSquare,
  ClipboardList,
  Coins,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Receipt,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { healthApi } from '../../lib/axios';
import { cn, getInitials } from '../../lib/format';
import { meApi } from '../../lib/api';
import type { NotificationRecord, UserRole } from '../../types';
import type { TranslationKey } from '../../i18n';
import { useExerciseGuard } from '../../context/ExerciseGuardContext';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { BrandLogo } from '../ui/BrandLogo';
import { Badge } from '../ui/Badge';

interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: React.ReactNode;
}

const roleNavMap: Record<UserRole, NavItem[]> = {
  Student: [
    { to: '/student/dashboard', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { to: '/student/courses', labelKey: 'nav.myCourses', icon: <BookOpen className="h-4 w-4" /> },
    { to: '/student/lessons', labelKey: 'nav.lessons', icon: <GraduationCap className="h-4 w-4" /> },
    { to: '/student/exercises', labelKey: 'nav.exercises', icon: <Sparkles className="h-4 w-4" /> },
    { to: '/student/exams', labelKey: 'nav.exams', icon: <FileCheck2 className="h-4 w-4" /> },
    { to: '/student/progress', labelKey: 'nav.progress', icon: <TrendingUp className="h-4 w-4" /> },
    { to: '/student/attendance', labelKey: 'nav.attendance', icon: <CheckSquare className="h-4 w-4" /> },
    { to: '/student/homework', labelKey: 'nav.homework', icon: <ClipboardList className="h-4 w-4" /> },
    { to: '/student/coins', labelKey: 'nav.coins', icon: <Coins className="h-4 w-4" /> },
    { to: '/student/certificates', labelKey: 'nav.certificates', icon: <Award className="h-4 w-4" /> },
    { to: '/student/messages', labelKey: 'nav.messages', icon: <MessageSquare className="h-4 w-4" /> },
    { to: '/student/profile', labelKey: 'nav.profile', icon: <Settings className="h-4 w-4" /> },
  ],
  Teacher: [
    { to: '/teacher/dashboard', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { to: '/teacher/groups', labelKey: 'nav.myGroups', icon: <FolderKanban className="h-4 w-4" /> },
    { to: '/teacher/students', labelKey: 'nav.students', icon: <Users className="h-4 w-4" /> },
    { to: '/teacher/exercises', labelKey: 'nav.exercisesQuestions', icon: <Sparkles className="h-4 w-4" /> },
    { to: '/teacher/homework', labelKey: 'nav.homeworkMgmt', icon: <ClipboardList className="h-4 w-4" /> },
    { to: '/teacher/exams', labelKey: 'nav.examsGrading', icon: <FileCheck2 className="h-4 w-4" /> },
    { to: '/teacher/attendance', labelKey: 'nav.attendanceMgmt', icon: <CheckSquare className="h-4 w-4" /> },
    { to: '/teacher/progress', labelKey: 'nav.studentProgress', icon: <TrendingUp className="h-4 w-4" /> },
    { to: '/teacher/messages', labelKey: 'nav.messages', icon: <MessageSquare className="h-4 w-4" /> },
    { to: '/teacher/profile', labelKey: 'nav.profile', icon: <Settings className="h-4 w-4" /> },
  ],
  Admin: [
    { to: '/admin/dashboard', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { to: '/admin/users', labelKey: 'nav.studentsTeachers', icon: <Users className="h-4 w-4" /> },
    { to: '/admin/branches', labelKey: 'nav.branches', icon: <Building2 className="h-4 w-4" /> },
    { to: '/admin/groups', labelKey: 'nav.groups', icon: <FolderKanban className="h-4 w-4" /> },
    { to: '/admin/courses', labelKey: 'nav.courses', icon: <BookOpen className="h-4 w-4" /> },
    { to: '/admin/schedules', labelKey: 'nav.schedules', icon: <CalendarClock className="h-4 w-4" /> },
    { to: '/admin/payments', labelKey: 'nav.payments', icon: <CreditCard className="h-4 w-4" /> },
    { to: '/admin/expenses', labelKey: 'nav.expenses', icon: <Receipt className="h-4 w-4" /> },
    { to: '/admin/reports', labelKey: 'nav.reports', icon: <BarChart3 className="h-4 w-4" /> },
    { to: '/admin/notifications', labelKey: 'nav.notifications', icon: <Bell className="h-4 w-4" /> },
    { to: '/admin/profile', labelKey: 'nav.profile', icon: <Settings className="h-4 w-4" /> },
  ],
  SuperAdmin: [
    { to: '/superadmin/overview', labelKey: 'nav.systemOverview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { to: '/superadmin/admins', labelKey: 'nav.adminMgmt', icon: <UserCog className="h-4 w-4" /> },
    { to: '/superadmin/branches', labelKey: 'nav.branchMgmt', icon: <Building2 className="h-4 w-4" /> },
    { to: '/superadmin/users', labelKey: 'nav.usersRoles', icon: <ShieldCheck className="h-4 w-4" /> },
    { to: '/superadmin/finance', labelKey: 'nav.financialStats', icon: <FileSpreadsheet className="h-4 w-4" /> },
    { to: '/superadmin/audit-logs', labelKey: 'nav.auditLogs', icon: <ClipboardList className="h-4 w-4" /> },
    { to: '/superadmin/settings', labelKey: 'nav.systemSettings', icon: <Settings className="h-4 w-4" /> },
    { to: '/superadmin/profile', labelKey: 'nav.profile', icon: <UserCog className="h-4 w-4" /> },
  ],
};

export const AppShell: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const guard = useExerciseGuard();

  useEffect(() => {
    let mounted = true;
    healthApi
      .check()
      .then(() => {
        if (mounted) setApiOnline(true);
      })
      .catch(() => {
        if (mounted) setApiOnline(false);
      });
    meApi
      .notifications()
      .then((list) => {
        if (mounted) setNotifications(list ?? []);
      })
      .catch(() => {
        if (mounted) setNotifications([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (!user) return null;

  const navItems = roleNavMap[user.role] ?? roleNavMap.Student;
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  const handleLogout = async () => {
    if (guard.isActiveRef.current) {
      setConfirmLogout(true);
      return;
    }
    await doLogout();
  };

  const doLogout = async () => {
    guard.setActive(false);
    await logout();
    toast(t('shell.signedOut'), 'info');
    navigate('/login');
  };

  const renderNavContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5 dark:border-slate-800/80">
        <BrandLogo />
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
            aria-label={t('shell.closeMenu')}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{user.fullName}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {user.email}
            </p>
          </div>
          <Badge variant="indigo">{t(`role.${user.role}` as TranslationKey)}</Badge>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                isActive
                  ? 'bg-indigo-50 text-indigo-700 shadow-2xs dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100',
              )
            }
          >
            {item.icon}
            <span className="truncate">{t(item.labelKey)}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-100 p-3 dark:border-slate-800/80">
        <div className="mb-2 flex items-center gap-2 px-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              apiOnline === true
                ? 'bg-emerald-500'
                : apiOnline === false
                  ? 'bg-amber-500'
                  : 'bg-slate-400',
            )}
          />
          <span>
            {apiOnline === true
              ? t('shell.apiOnline')
              : apiOnline === false
                ? t('shell.apiOffline')
                : t('shell.apiChecking')}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>{t('shell.signOut')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-slate-200/80 bg-white lg:block dark:border-slate-800 dark:bg-slate-900/95">
        <div className="sticky top-0 h-screen">{renderNavContent()}</div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative z-10 h-full w-72 bg-white shadow-xl dark:bg-slate-900"
            >
              {renderNavContent(() => setMobileOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label={t('shell.openMenu')}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t('shell.workspace', { role: t(`role.${user.role}` as TranslationKey) })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
              aria-label={t('shell.toggleTheme')}
              title={t('shell.toggleTheme')}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                aria-label={t('shell.notifications')}
                title={t('shell.notifications')}
              >
                <Bell className="h-4 w-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-indigo-600" />
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                        {t('shell.notifications')}
                      </span>
                      <Badge variant="indigo">{t('shell.unread', { n: unreadNotifs })}</Badge>
                    </div>
                    <div className="max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.length === 0 && (
                        <p className="rounded-xl bg-slate-50/70 p-3 text-center text-xs text-slate-500 dark:bg-slate-800/40">
                          {t('shell.noNotifications')}
                        </p>
                      )}
                      {notifications.slice(0, 4).map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            'rounded-xl p-2.5 text-xs',
                            n.isRead
                              ? 'bg-slate-50/70 dark:bg-slate-800/40'
                              : 'bg-indigo-50/70 dark:bg-indigo-950/30',
                          )}
                        >
                          <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                          <p className="mt-0.5 text-slate-600 dark:text-slate-300">{n.body}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{fmt.dateTime(n.createdAt)}</p>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Avatar Pill */}
            <NavLink
              to={`/${user.role.toLowerCase()}/profile`}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pr-2.5 pl-1.5 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                {getInitials(user.fullName)}
              </div>
              <span className="hidden max-w-28 truncate text-xs font-semibold md:inline">
                {user.firstName}
              </span>
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>

        <ConfirmDialog
          open={confirmLogout}
          title={t('guard.title')}
          message={t('guard.message')}
          confirmLabel={t('guard.leaveAndSignOut')}
          cancelLabel={t('guard.stay')}
          onCancel={() => setConfirmLogout(false)}
          onConfirm={() => {
            setConfirmLogout(false);
            void doLogout();
          }}
        />
      </div>
    </div>
  );
};
