import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { SPOKEN_LANGUAGES } from '../../lib/studyTasks';
import type { LessonExercise } from '../../types';
import { SpeakButtons } from '../study/SpeakButtons';

const FIELD =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-indigo-400 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-white';

/** Admin: the fields of a card or of a sentence to build. */
export const StudyTaskFields: React.FC<{
  item: LessonExercise;
  onChange: (patch: Partial<LessonExercise>) => void;
}> = ({ item, onChange }) => {
  const { t } = useLanguage();
  const word = item.kind === 'word';
  const spoken = word ? item.prompt : item.solution.split('\n')[0];
  const label = (text: string, input: React.ReactNode) => (
    <label className="block space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
      <span>{text}</span>
      {input}
    </label>
  );
  return (
    <div className="space-y-2">
      {/* Only a language course has a voice. */}
      {item.codeLanguage && label(
        t('exercises.taughtLanguage'),
        <select value={item.codeLanguage} onChange={(e) => onChange({ codeLanguage: e.target.value })} className={FIELD}>
          {SPOKEN_LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>,
      )}
      {label(t(word ? 'exercises.word' : 'exercises.sentenceShown'), <input dir="auto" value={item.prompt} onChange={(e) => onChange({ prompt: e.target.value })} className={FIELD} />)}
      {label(
        t(word ? 'exercises.wordTranslation' : 'exercises.sentenceRight'),
        <textarea dir="auto" rows={2} value={item.solution} onChange={(e) => onChange({ solution: e.target.value })} className={FIELD} />,
      )}
      {!word && label(t('exercises.extraWords'), <textarea dir="auto" rows={2} value={item.setup} onChange={(e) => onChange({ setup: e.target.value })} className={FIELD} />)}
      {label(t(word ? 'exercises.wordExample' : 'exercises.hintField'), <input dir="auto" value={item.hint} onChange={(e) => onChange({ hint: e.target.value })} className={FIELD} />)}
      {item.codeLanguage && spoken.trim() && <SpeakButtons text={spoken} language={item.codeLanguage} />}
    </div>
  );
};
