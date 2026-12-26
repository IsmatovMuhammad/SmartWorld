import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Moon,
  Receipt,
  Settings,
  ShieldCheck,
  Sun,
  UserCog,
  Users,
  X,
  Bot,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { cn, getInitials } from '../../lib/format';
import type { UserRole } from '../../types';
import type { TranslationKey } from '../../i18n';
import { BottomNav, type NavItem } from './BottomNav';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { BrandLogo } from '../ui/BrandLogo';
import { ServerStatus } from './ServerStatus';

/** Chats fill the whole screen height, and the keyboard needs the room: no bottom bar there. */
const FULL_HEIGHT_PAGES = ['/admin/ai', '/student/practice'];

const roleNavMap: Record<UserRole, NavItem[]> = {
  Student: [
    { to: '/student/dashboard', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" />, inBottomNav: true },
    { to: '/student/lessons', labelKey: 'nav.lessons', icon: <GraduationCap className="h-4 w-4" />, inBottomNav: true },
    { to: '/student/my-courses', labelKey: 'nav.myCourses', icon: <Library className="h-4 w-4" />, inBottomNav: true },
    { to: '/student/payments', labelKey: 'nav.payments', icon: <CreditCard className="h-4 w-4" />, inBottomNav: true },
    { to: '/student/profile', labelKey: 'nav.profile', icon: <Settings className="h-4 w-4" /> },
  ],
  Admin: [
    { to: '/admin/dashboard', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" />, inBottomNav: true },
    { to: '/admin/users', labelKey: 'nav.students', icon: <Users className="h-4 w-4" />, inBottomNav: true },
    { to: '/admin/branches', labelKey: 'nav.branches', icon: <Building2 className="h-4 w-4" /> },
    { to: '/admin/lessons', labelKey: 'nav.lessons', icon: <GraduationCap className="h-4 w-4" />, inBottomNav: true },
    { to: '/admin/ai', labelKey: 'nav.aiAssistant', icon: <Bot className="h-4 w-4" /> },
    { to: '/admin/payments', labelKey: 'nav.payments', icon: <CreditCard className="h-4 w-4" />, inBottomNav: true },
    { to: '/admin/expenses', labelKey: 'nav.expenses', icon: <Receipt className="h-4 w-4" /> },
    { to: '/admin/reports', labelKey: 'nav.reports', icon: <BarChart3 className="h-4 w-4" /> },
    { to: '/admin/profile', labelKey: 'nav.profile', icon: <Settings className="h-4 w-4" /> },
  ],
  SuperAdmin: [
    { to: '/superadmin/overview', labelKey: 'nav.systemOverview', icon: <LayoutDashboard className="h-4 w-4" />, inBottomNav: true },
    { to: '/admin/users', labelKey: 'nav.students', icon: <Users className="h-4 w-4" />, inBottomNav: true },
    { to: '/admin/lessons', labelKey: 'nav.lessons', icon: <GraduationCap className="h-4 w-4" />, inBottomNav: true },
    { to: '/admin/ai', labelKey: 'nav.aiAssistant', icon: <Bot className="h-4 w-4" /> },
    { to: '/admin/payments', labelKey: 'nav.payments', icon: <CreditCard className="h-4 w-4" />, inBottomNav: true },
    { to: '/admin/expenses', labelKey: 'nav.expenses', icon: <Receipt className="h-4 w-4" /> },
    { to: '/superadmin/admins', labelKey: 'nav.adminMgmt', icon: <UserCog className="h-4 w-4" /> },
    { to: '/superadmin/branches', labelKey: 'nav.branchMgmt', icon: <Building2 className="h-4 w-4" /> },
    { to: '/superadmin/users', labelKey: 'nav.usersRoles', icon: <ShieldCheck className="h-4 w-4" /> },
    { to: '/superadmin/finance', labelKey: 'nav.financialStats', icon: <FileSpreadsheet className="h-4 w-4" /> },
    { to: '/superadmin/audit-logs', labelKey: 'nav.auditLogs', icon: <ClipboardList className="h-4 w-4" /> },
    { to: '/superadmin/profile', labelKey: 'nav.profile', icon: <UserCog className="h-4 w-4" /> },
  ],
};

export const AppShell: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const navItems = roleNavMap[user.role] ?? roleNavMap.Student;
  const showBottomNav = !FULL_HEIGHT_PAGES.includes(pathname);

  const handleLogout = async () => {
    await logout();
    toast(t('shell.signedOut'), 'info');
    navigate('/login');
  };

  const renderNavContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5 dark:border-[#232D52]">
        <BrandLogo />
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-[#1A2142]"
            aria-label={t('shell.closeMenu')}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-2 overflow-y-auto px-4 pt-6 pb-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all',
                isActive
                  ? 'bg-indigo-50 text-indigo-700 shadow-2xs dark:bg-[#2A2370] dark:text-[#B9B2FF]'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-[#8A93B5] dark:hover:bg-[#1A2142] dark:hover:text-white',
              )
            }
          >
            {item.icon}
            <span className="truncate">{t(item.labelKey)}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-100 p-3 dark:border-[#232D52]">
        {/* Only for the staff: a student can do nothing with it. */}
        {user.role !== 'Student' && <ServerStatus />}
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
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1024] dark:text-slate-100">
      {/* Desktop Sidebar */}
      {/* Fixed to the viewport, so it never scrolls away when a page grows taller than the screen. */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-68 border-r border-slate-200/80 bg-white lg:block dark:border-[#232D52] dark:bg-[#121A33]">
        {renderNavContent()}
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
              className="relative z-10 h-full w-72 bg-white shadow-xl dark:bg-[#121A33]"
            >
              {renderNavContent(() => setMobileOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-68">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-[#232D52] dark:bg-[#121A33]/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-[#1A2142]"
              aria-label={t('shell.openMenu')}
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandLogo compact className="sm:hidden" />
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
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-[#2C3866] dark:bg-[#1A2142] dark:text-slate-300 dark:hover:bg-[#232D52] cursor-pointer"
              aria-label={t('shell.toggleTheme')}
              title={t('shell.toggleTheme')}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Avatar Pill */}
            <NavLink
              to={`/${user.role.toLowerCase()}/profile`}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pr-2.5 pl-1.5 transition hover:bg-slate-50 dark:border-[#2C3866] dark:bg-[#1A2142] dark:hover:bg-[#232D52]"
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

        <main
          className={cn(
            'mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10',
            // Room for the bottom bar, so it never covers the end of the page.
            showBottomNav && 'max-lg:pb-24',
          )}
        >
          <Outlet />
        </main>
      </div>

      {showBottomNav && <BottomNav items={navItems.filter((item) => item.inBottomNav)} />}
    </div>
  );
};
