import React from 'react';
import { Star } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const STARS = [1, 2, 3];

/** Three stars in a row; the earned ones are filled. */
export const StarRow: React.FC<{ stars: number; size?: 'sm' | 'lg' }> = ({ stars, size = 'sm' }) => {
  const { t } = useLanguage();
  return (
    <span role="img" aria-label={t('study.stars', { n: stars })} className={size === 'lg' ? 'flex justify-center gap-2' : 'inline-flex gap-0.5'}>
      {STARS.map((n) => (
        <Star key={n} className={`${size === 'lg' ? 'h-14 w-14' : 'h-5 w-5'} ${n <= stars ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-[#4A5688]'}`} />
      ))}
    </span>
  );
};
