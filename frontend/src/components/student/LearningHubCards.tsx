import React from 'react';
import { ArrowRight, Check, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import { useApi } from '../../lib/useApi';
import { ENTRIES, isLearned } from '../../pages/student/words/wordsStore';
import leoImage from '../../assets/leo.png';

interface HubCardProps {
  to: string;
  title: string;
  description: string;
  /** The picture at the top, and the color behind it. */
  picture: React.ReactNode;
  pictureColor: string;
  /** How far the student is; left out when there is nothing to count or it is still loading. */
  progress?: { percent: number; text: string; color: string };
  className?: string;
}

/** One big entry card: the whole card is a link, so it is easy to press on a phone. */
const HubCard: React.FC<HubCardProps> = ({ to, title, description, picture, pictureColor, progress, className }) => (
  <Link
    to={to}
    className={cn(
      'group flex h-full flex-col overflow-hidden rounded-3xl transition duration-200 hover:-translate-y-1.5 hover:shadow-xl focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none',
      glassSurface,
      className,
    )}
  >
    <div aria-hidden="true" className={cn('relative h-52 overflow-hidden', pictureColor)}>
      {picture}
    </div>
    <div className="flex flex-1 flex-col p-6 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h3>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-[#9AA3C4]">{description}</p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFC83D] text-slate-900 transition-transform duration-200 group-hover:translate-x-1">
          <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
        </span>
      </div>
      {progress && (
        <div className="mt-auto pt-6">
          <p className="text-sm font-semibold text-slate-700 dark:text-[#C3CAE6]">{progress.text}</p>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-[#232D52]">
            <motion.div
              className={cn('h-full rounded-full', progress.color)}
              initial={{ width: 0 }}
              animate={{ width: `${progress.percent}%` }}
              transition={{ duration: 0.9, ease: 'easeOut', delay: 0.3 }}
            />
          </div>
        </div>
      )}
    </div>
  </Link>
);

/** Round steps going up, like the lesson path itself. */
const PathPicture: React.FC = () => (
  <>
    <svg viewBox="0 0 320 208" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <path d="M-10 190 C 60 190, 50 128, 110 128 S 170 70, 215 74 S 270 30, 335 14" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="10" strokeLinecap="round" strokeDasharray="0 22" />
    </svg>
    <span className="absolute bottom-7 left-[14%] flex h-14 w-14 items-center justify-center rounded-full bg-emerald-400 text-white shadow-lg transition-transform duration-300 group-hover:-translate-y-1">
      <Check className="h-7 w-7" strokeWidth={3.5} />
    </span>
    <span className="absolute top-[72px] left-[40%] flex h-16 w-16 items-center justify-center rounded-full bg-[#FFC83D] text-slate-900 shadow-lg transition-transform delay-75 duration-300 group-hover:-translate-y-2">
      <Star className="h-8 w-8" fill="currentColor" />
    </span>
    <span className="absolute top-6 right-[13%] flex h-14 w-14 items-center justify-center rounded-full bg-white/20 text-2xl shadow-lg transition-transform delay-150 duration-300 group-hover:-translate-y-1">🏆</span>
  </>
);

/** Leo with a speech bubble. */
const LeoPicture: React.FC = () => (
  <>
    <img
      src={leoImage}
      alt=""
      draggable={false}
      className="absolute top-4 left-[8%] w-52 max-w-none transition-transform duration-300 group-hover:scale-105"
    />
    <span className="absolute top-9 right-[10%] rounded-3xl rounded-bl-md bg-white px-5 py-3 text-lg font-extrabold text-slate-900 shadow-lg transition-transform duration-300 group-hover:-translate-y-1">
      Hello! 👋
    </span>
  </>
);

const FLASH_CARDS = [
  { emoji: '🐶', word: 'dog', place: 'left-[5%] top-14 -rotate-12 group-hover:-rotate-[16deg]' },
  { emoji: '🚗', word: 'car', place: 'right-[5%] top-14 rotate-12 group-hover:rotate-[16deg]' },
  { emoji: '🍎', word: 'apple', place: 'left-1/2 top-9 -translate-x-1/2 group-hover:-translate-y-2' },
];

/** Three word cards laid out like a hand of cards. */
const WordsPicture: React.FC = () => (
  <>
    {FLASH_CARDS.map((c) => (
      <span key={c.word} className={cn('absolute flex h-32 w-24 flex-col items-center justify-center gap-2 rounded-2xl bg-white shadow-lg transition-transform duration-300', c.place)}>
        <span className="text-4xl">{c.emoji}</span>
        <span className="text-sm font-bold text-slate-800">{c.word}</span>
      </span>
    ))}
  </>
);

const percentOf = (done: number, total: number) => (total ? (done / total) * 100 : 0);

/** The three ways to learn English: the lesson path, talking with Leo, and new words. */
export const LearningHubCards: React.FC = () => {
  const { t } = useLanguage();
  // Only the progress lines need these: if a request fails, the cards still open their pages.
  const path = useApi(() => studentApi.learningPath()).data;
  const words = useApi(() => studentApi.words()).data;
  const learned = words ? ENTRIES.filter((e) => isLearned(words, e.en)).length : 0;

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:gap-8 xl:grid-cols-3">
      <HubCard
        to="/student/path"
        title={t('student.lessons.hub.lessonsTitle')}
        description={t('student.lessons.hub.lessonsDesc')}
        picture={<PathPicture />}
        pictureColor="bg-[#4B3BD1]"
        progress={
          path
            ? {
                percent: percentOf(path.completedLevels, path.totalLevels),
                text: t('student.dashboard.levelsDone', { done: path.completedLevels, total: path.totalLevels }),
                color: 'bg-indigo-500 dark:bg-[#8B7DFF]',
              }
            : undefined
        }
      />
      <HubCard
        to="/student/words"
        title={t('student.lessons.hub.wordsTitle')}
        description={t('student.lessons.hub.wordsDesc')}
        picture={<WordsPicture />}
        pictureColor="bg-[#F97352]"
        progress={
          words
            ? {
                percent: percentOf(learned, ENTRIES.length),
                text: t('words.learned', { n: learned, total: ENTRIES.length }),
                color: 'bg-[#F97352]',
              }
            : undefined
        }
      />
      <HubCard
        to="/student/practice"
        title={t('student.lessons.hub.practiceTitle')}
        description={t('student.lessons.hub.practiceDesc')}
        picture={<LeoPicture />}
        pictureColor="bg-[#38B6E8]"
        // The third card takes the whole second row while there are two in a row.
        className="md:col-span-2 xl:col-span-1"
      />
    </div>
  );
};
