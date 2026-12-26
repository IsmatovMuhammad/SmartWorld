import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Database, FileText } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { mainFileName } from './CodeEditor';

/** A short mark and a colour for each language, like the file icons of an editor. */
const BADGES: Record<string, [string, string]> = {
  python: ['Py', 'bg-[#3572A5] text-[#FFE873]'],
  javascript: ['JS', 'bg-[#F7DF1E] text-black'],
  typescript: ['TS', 'bg-[#3178C6] text-white'],
  csharp: ['C#', 'bg-[#68217A] text-white'],
  java: ['Jv', 'bg-[#E76F00] text-white'],
  cpp: ['C+', 'bg-[#00599C] text-white'],
  c: ['C', 'bg-[#5C6BC0] text-white'],
  go: ['Go', 'bg-[#00ADD8] text-black'],
  rust: ['Rs', 'bg-[#DEA584] text-black'],
  php: ['Ph', 'bg-[#777BB4] text-white'],
  ruby: ['Rb', 'bg-[#CC342D] text-white'],
  kotlin: ['Kt', 'bg-[#A97BFF] text-black'],
};

export const FileIcon: React.FC<{ language: string }> = ({ language }) => {
  if (language === 'text') return <FileText className="h-4 w-4 shrink-0 text-slate-300" />;
  const name = mainFileName(language);
  if (name.endsWith('.sql')) return <Database className="h-4 w-4 shrink-0 text-amber-300" />;
  const [mark, colors] = BADGES[language] ?? [name.split('.')[1].slice(0, 2), 'bg-slate-600 text-white'];
  return (
    <span aria-hidden className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-[9px] font-extrabold leading-none ${colors}`}>
      {mark}
    </span>
  );
};

export interface ExplorerFile {
  id: string;
  name: string;
  language: string;
  readOnly?: boolean;
}

/** The student's own file: U new, M changed, ✓ solved, as Git marks files in an editor. */
export type FileState = 'new' | 'changed' | 'solved';
const STATE_MARK: Record<FileState, string> = { new: 'U', changed: 'M', solved: '✓' };

/** The "Practice" folder with the files of the task. */
export const Explorer: React.FC<{ files: ExplorerFile[]; current: string; state: FileState; onOpen: (id: string) => void }> = ({ files, current, state, onOpen }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(true);
  const Arrow = open ? ChevronDown : ChevronRight;
  return (
    <div className="py-2">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-1 px-3 py-1 text-left text-[13px] font-bold text-slate-100 hover:bg-white/5">
        <Arrow className="h-4 w-4" />
        Practice
      </button>
      {open &&
        files.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onOpen(f.id)}
            aria-current={current === f.id}
            className={`flex w-full items-center gap-2 border-l-2 py-1.5 pl-7 pr-3 text-left text-[13px] ${
              current === f.id ? 'border-indigo-400 bg-white/10' : 'border-transparent hover:bg-white/5'
            } ${f.readOnly ? 'text-slate-300' : state === 'changed' ? 'text-amber-200' : 'text-emerald-300'}`}
          >
            <FileIcon language={f.language} />
            <span className="min-w-0 flex-1 truncate">{f.name}</span>
            {f.readOnly ? (
              <span className="text-[10px] text-slate-400">{t('practice.ide.readOnly')}</span>
            ) : (
              <span className="text-[11px] font-bold" title={t(`practice.file.${state}`)}>
                {STATE_MARK[state]}
              </span>
            )}
          </button>
        ))}
    </div>
  );
};
