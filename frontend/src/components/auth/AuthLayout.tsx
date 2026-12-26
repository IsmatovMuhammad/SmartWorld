import React from 'react';
import { motion } from 'framer-motion';
import { BarChart3, BookOpen, Moon, Play, Star, Sun, Users } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { Skyline, StudyIllustration, WorldMapDots } from './AuthArt';

/* Shared frame of the sign-in and sign-up screens: background, header, hero on the left, a card on the right. */

export const fadeUp = (delay: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] as const },
});

export const authFieldClass =
  'w-full rounded-xl border border-slate-200 bg-white/80 pl-11 text-sm text-slate-900 placeholder:text-slate-400 transition ' +
  'hover:border-violet-300 focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/15 focus:outline-none ' +
  'dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:border-violet-400/40 dark:focus:border-violet-400 dark:focus:bg-white/[0.06] ' +
  // keep browser autofill from painting the fields light grey/yellow
  'autofill:shadow-[inset_0_0_0_1000px_#ffffff] dark:autofill:shadow-[inset_0_0_0_1000px_#1A1840] dark:autofill:[-webkit-text-fill-color:#F1F5F9]';

export const authLabelClass = 'block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-200';

export const authLinkClass =
  'font-semibold text-violet-600 underline decoration-violet-300 underline-offset-4 transition hover:text-violet-700 hover:decoration-violet-600 dark:text-violet-300 dark:decoration-violet-400/50 dark:hover:text-violet-200';

export const authButtonClass =
  'group h-12 w-full rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-violet-600 bg-[length:200%_100%] text-[15px] shadow-md shadow-violet-600/20 transition-all duration-500 hover:bg-[position:100%_0] hover:shadow-violet-600/30 dark:shadow-violet-500/15';

/** Renders `text` with the first occurrence of `word` in the brand violet. */
export const Highlight: React.FC<{ text: string; word: string }> = ({ text, word }) => {
  const at = word ? text.indexOf(word) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="bg-gradient-to-r from-violet-600 to-indigo-500 bg-clip-text text-transparent dark:from-violet-400 dark:to-indigo-300">
        {word}
      </span>
      {text.slice(at + word.length)}
    </>
  );
};

/** Label + input with a leading icon; `trailing` sits inside the field on the right (e.g. show-password). */
export const AuthField: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & {
    id: string;
    label: React.ReactNode;
    icon: React.ReactNode;
    labelAside?: React.ReactNode;
    trailing?: React.ReactNode;
    hint?: string;
    compact?: boolean;
  }
> = ({ id, label, icon, labelAside, trailing, hint, compact, className, ...input }) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={id} className={authLabelClass}>
        {label}
      </label>
      {labelAside}
    </div>
    <div className="group relative">
      <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-400 transition group-focus-within:text-violet-500 [&>svg]:h-4 [&>svg]:w-4">
        {icon}
      </span>
      <input
        id={id}
        {...input}
        className={`${authFieldClass} ${compact ? 'h-11' : 'h-12'} ${trailing ? 'pr-12' : 'pr-4'} ${className ?? ''}`}
      />
      {trailing && <div className="absolute top-1/2 right-1 -translate-y-1/2 sm:right-2">{trailing}</div>}
    </div>
    {hint && <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">{hint}</p>}
  </div>
);

export const AuthError: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      role="alert"
      className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
    >
      {message}
    </motion.div>
  ) : null;

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  /** Card width; the sign-up form is wider for its two-column rows. */
  cardWidth?: 'md' | 'lg';
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, cardWidth = 'md', children }) => {
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const themeLabel = theme === 'dark' ? t('auth.lightTheme') : t('auth.darkTheme');

  const features = [
    { icon: <Play className="h-4 w-4 fill-current" />, text: t('auth.hero.feature1') },
    { icon: <BarChart3 className="h-4 w-4" />, text: t('auth.hero.feature2') },
    { icon: <Users className="h-4 w-4" />, text: t('auth.hero.feature3') },
  ];

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden lg:h-dvh bg-[#F5F3FF] text-slate-900 dark:bg-[#0A0A24] dark:text-white">
      {/* ───────── Background ───────── */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -left-40 h-[34rem] w-[34rem] rounded-full bg-violet-300/25 blur-3xl dark:bg-violet-700/15" />
        <div className="absolute top-1/4 right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-indigo-200/35 blur-3xl dark:bg-indigo-600/12" />
        <div className="absolute bottom-[-12rem] left-1/3 h-[28rem] w-[28rem] rounded-full bg-sky-200/30 blur-3xl dark:bg-blue-700/10" />
        <WorldMapDots className="absolute top-0 right-0 w-[70%] max-w-5xl text-violet-400/25 dark:text-indigo-300/15" />
        <svg viewBox="0 0 1440 220" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-40 w-full">
          <path d="M0 140 C 260 60, 520 200, 780 130 S 1240 60, 1440 120 V220 H0 Z" className="fill-violet-200/50 dark:fill-indigo-500/10" />
          <path d="M0 180 C 300 120, 620 230, 900 170 S 1300 130, 1440 170 V220 H0 Z" className="fill-violet-300/40 dark:fill-violet-600/15" />
        </svg>
        <Skyline className="absolute right-[4%] bottom-0 aspect-[600/140] h-28 text-violet-400/30 sm:h-36 dark:text-indigo-300/15" />
      </div>

      {/* ───────── Header ───────── */}
      <motion.header
        {...fadeUp(0)}
        className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 pt-5 sm:px-8 lg:pt-7 [@media(max-height:760px)]:pt-4"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-500/20">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight">
              Learn<span className="text-violet-600 dark:text-violet-400">ing</span>
            </div>
            <p className="text-xs text-slate-500 max-sm:hidden dark:text-slate-400">{t('auth.hero.product')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-violet-200 bg-white/70 text-slate-600 backdrop-blur transition hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <LanguageSwitcher className="h-10 rounded-full! border-violet-200! bg-white/70! px-3.5! backdrop-blur dark:border-white/15! dark:bg-white/5!" />
        </div>
      </motion.header>

      {/* ───────── Content ───────── */}
      {/* Phone and tablet: the whole page scrolls, so the keyboard never hides a field for good. Computer: only this part scrolls, without a visible bar. */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-4 lg:min-h-0 lg:overflow-y-auto py-6 [scrollbar-width:none] [@media(max-height:760px)]:py-3 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pb-10 [&::-webkit-scrollbar]:hidden">
        {/* Hero */}
        <div className="hidden lg:block">
          <motion.div
            {...fadeUp(0.06)}
            className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-100/70 px-3.5 py-1.5 text-xs font-semibold text-violet-700 dark:border-violet-400/30 dark:bg-violet-500/10 dark:text-violet-100"
          >
            <Star className="h-3.5 w-3.5 fill-current" />
            {t('auth.hero.badge')}
          </motion.div>

          <motion.h1
            {...fadeUp(0.12)}
            className="mt-6 max-w-xl text-5xl leading-[1.08] font-extrabold tracking-tight text-slate-900 xl:text-[3.25rem] dark:text-white [@media(max-height:820px)]:text-[2.6rem]"
          >
            <Highlight text={t('auth.hero.title')} word={t('auth.hero.highlight')} />
          </motion.h1>

          <motion.p {...fadeUp(0.18)} className="mt-5 max-w-md text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {t('auth.hero.text')}
          </motion.p>

          <ul className="mt-6 space-y-3">
            {features.map((f, i) => (
              <motion.li key={i} {...fadeUp(0.24 + i * 0.06)} className="flex items-center gap-3.5 text-[15px] font-medium text-slate-700 dark:text-slate-200">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-violet-600 shadow-sm ring-1 ring-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/25">
                  {f.icon}
                </span>
                {f.text}
              </motion.li>
            ))}
          </ul>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: [0, -8, 0] }}
            transition={{
              opacity: { duration: 0.6, delay: 0.4 },
              y: { duration: 6, delay: 0.4, repeat: Infinity, ease: 'easeInOut' },
            }}
            className="-ml-6 mt-2 w-[min(380px,38vh)] [@media(max-height:780px)]:hidden"
          >
            <StudyIllustration className="w-full drop-shadow-[0_16px_28px_rgba(99,102,241,0.12)]" />
          </motion.div>
        </div>

        {/* Card */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className={`mx-auto w-full lg:mr-0 ${cardWidth === 'lg' ? 'max-w-lg' : 'max-w-md'}`}
        >
          <div className="relative rounded-[28px] border border-white bg-white/75 p-5 shadow-[0_24px_60px_-28px_rgba(109,40,217,0.18)] backdrop-blur-xl sm:p-9 sm:[@media(max-height:760px)]:p-6 dark:border-violet-400/15 dark:bg-[#14123A]/60 dark:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.5)]">
            <div className="pointer-events-none absolute inset-x-12 -top-px h-px bg-gradient-to-r from-transparent via-violet-500/35 to-transparent dark:via-violet-300/30" />

            <h2 className="text-[26px] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              <Highlight text={title} word="Learning" />
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-300/80">{subtitle}</p>

            {children}
          </div>

          <p className="mt-6 text-center text-xs text-slate-400 dark:text-slate-500 [@media(max-height:760px)]:hidden">© {new Date().getFullYear()} Learning</p>
        </motion.div>
      </main>
    </div>
  );
};
