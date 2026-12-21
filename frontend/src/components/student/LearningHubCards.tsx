import React from 'react';
import { ArrowRight, BookA, BookOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import leoImage from '../../assets/leo.png';

interface HubCardProps {
  title: string;
  description: string;
  action: string;
  /** Picture on the left: an image or an icon tile. */
  media: React.ReactNode;
  /** Soft background tint behind the picture. */
  tint: string;
  /** What the button does; without it the button does nothing yet. */
  onAction?: () => void;
}

const HubCard: React.FC<HubCardProps> = ({ title, description, action, media, tint, onAction }) => (
  <div className="group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:border-[#232D52] dark:bg-[#141C36] dark:hover:border-[#2C3866]">
    <div className={`relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl ${tint}`}>{media}</div>
    <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
      <div className="min-w-0">
        <h3 className="text-base font-bold leading-tight text-slate-900 dark:text-white">{title}</h3>
        <p className="mt-1 text-xs leading-snug text-slate-500 dark:text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#6C63FF] px-4 text-xs font-bold text-white shadow-[0_8px_20px_-10px_#4F46E5] transition-[transform,box-shadow,background-color] duration-100 hover:bg-[#7F78FF] active:scale-[0.98] active:shadow-none focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6C63FF]/30"
      >
        {action}
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
);

/** Three entry cards at the top of the student's Lessons page: practice with Leo, lessons, vocabulary. */
export const LearningHubCards: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <HubCard
        title={t('student.lessons.hub.practiceTitle')}
        description={t('student.lessons.hub.practiceDesc')}
        action={t('student.lessons.hub.go')}
        onAction={() => navigate('/student/practice')}
        tint="bg-gradient-to-br from-sky-50 to-indigo-100 dark:from-sky-950/60 dark:to-indigo-950/60"
        media={
          <img
            src={leoImage}
            alt="Leo"
            className="absolute bottom-0 h-[115%] w-auto max-w-none object-contain drop-shadow-md transition-transform duration-300 group-hover:scale-105"
            draggable={false}
          />
        }
      />
      <HubCard
        title={t('student.lessons.hub.lessonsTitle')}
        description={t('student.lessons.hub.lessonsDesc')}
        action={t('student.lessons.hub.go')}
        onAction={() => navigate('/student/path')}
        tint="bg-indigo-50 dark:bg-indigo-950/60"
        media={
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/30">
            <BookOpen className="h-7 w-7" />
          </span>
        }
      />
      <HubCard
        title={t('student.lessons.hub.wordsTitle')}
        description={t('student.lessons.hub.wordsDesc')}
        action={t('student.lessons.hub.go')}
        onAction={() => navigate('/student/words')}
        tint="bg-amber-50 dark:bg-amber-950/40"
        media={
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm shadow-amber-500/30">
            <BookA className="h-7 w-7" />
          </span>
        }
      />
    </div>
  );
};
