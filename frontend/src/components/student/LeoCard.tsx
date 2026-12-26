import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import leoImage from '../../assets/leo.png';

interface LeoCardProps {
  /** The small line above the title. */
  caption?: string;
  emoji: string;
  title: string;
  /** A sentence under the title. */
  text?: string;
  /** Small labels under the title: what is inside. */
  tags?: React.ReactNode;
  /** The words on the yellow button. */
  action: string;
  /** Where the card leads: another page ("to") or something on this page ("onClick"). */
  to?: string;
  onClick?: () => void;
}

const CARD =
  'group relative block w-full cursor-pointer overflow-hidden rounded-[2rem] bg-linear-120 from-[#5B49E8] via-[#4B3BD1] to-[#2C2191] p-5 text-left text-white shadow-lg shadow-indigo-900/25 transition duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:ring-4 focus-visible:ring-indigo-500/50 focus-visible:outline-none sm:p-8 sm:pr-64';

/** The brightest card of a page: Leo and one big button. The whole card can be pressed. */
export const LeoCard: React.FC<LeoCardProps> = ({ caption, emoji, title, text, tags, action, to, onClick }) => {
  const content = (
    <>
      {/* Soft light behind Leo; decoration only. */}
      <span aria-hidden="true" className="absolute -right-10 -bottom-24 h-80 w-80 rounded-full bg-[#38BDF8]/35 blur-3xl" />
      <span aria-hidden="true" className="absolute -top-24 left-1/4 h-56 w-56 rounded-full bg-[#A78BFA]/30 blur-3xl" />
      {/* On a phone Leo looks out from behind the wide button; on a big screen he stands on the right. */}
      <img
        src={leoImage}
        alt=""
        draggable={false}
        className="absolute right-4 bottom-6 w-24 transition-transform duration-300 group-hover:scale-105 sm:top-6 sm:right-8 sm:bottom-auto sm:w-48"
      />
      {caption && <span className="relative mb-1.5 block pr-28 text-sm font-semibold text-white/85 sm:pr-0">{caption}</span>}
      <span className="relative flex min-h-14 items-center gap-4 pr-28 text-2xl leading-tight font-extrabold sm:pr-0 sm:text-3xl">
        <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-3xl ring-1 ring-white/20">
          {emoji}
        </span>
        <span className="min-w-0 break-words">{title}</span>
      </span>
      {text && <span className="relative mt-2 block pr-28 text-white/85 sm:pr-0">{text}</span>}
      {tags && <span className="relative mt-4 flex flex-wrap gap-2 pr-28 sm:pr-0">{tags}</span>}
      <span className="relative mt-4 flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#FFC83D] px-6 font-bold text-slate-900 shadow-lg shadow-black/20 transition-colors group-hover:bg-[#FFD666] sm:mt-6 sm:w-fit sm:px-8">
        {action}
        <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2.5} />
      </span>
    </>
  );
  if (to) {
    return (
      <Link to={to} className={CARD}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={CARD}>
      {content}
    </button>
  );
};
