import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Circle, Eye, FileText, Loader2, Play, Plus, Square, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { TranslationKey } from '../../i18n';
import type { AiCommand } from '../../lib/aiCommands';
import type { AiWishes } from '../../lib/aiWishes';
import { aiApi } from '../../lib/api';
import { MAX_LESSON_TITLE } from '../../lib/lectureFiles';
import { useApi } from '../../lib/useApi';
import { categoryOf, hasCode } from '../../lib/courseCategories';
import { useInstalledLanguages } from '../../lib/useInstalledLanguages';
import type { AiLanguage, AiLessonDraft, ContentLanguage, LessonCourseDetail } from '../../types';
import { CodeRunnerWarning } from './CodeRunnerWarning';
import { sectionFor } from './CourseSections';
import { LessonExampleView } from './LessonExampleView';
import { lectureSection, lessonByTitle, lessonsOf, sameTitle, useLectureBatch, type BatchOptions, type BatchRow, type BatchStep, type LectureSource } from './useLectureBatch';

/** An order the admin sees as a plan before anything starts. */
export interface BatchPlan {
  /** A new id starts the work again. */
  id: number;
  course: LessonCourseDetail;
  sources: LectureSource[];
  commands: AiCommand[];
  wishes: AiWishes;
}

const COMMANDS: AiCommand[] = ['lesson', 'voice', 'practice'];
const STEP_LABEL: Record<BatchStep, TranslationKey> = {
  lecture: 'ai.batch.lecture',
  lesson: 'ai.batch.lesson',
  voice: 'ai.batch.voice',
  practice: 'ai.batch.practice',
};
const LESSON_NUMBERS = [1, 2, 3];
const TASK_NUMBERS = [0, 1, 2, 3, 4, 5];

const isMade = (row: BatchRow, step: BatchStep): boolean =>
  step === 'lecture' ? row.lectureId !== null : step === 'lesson' ? row.drafts !== null : step === 'voice' ? row.narration !== null : row.practiceId !== null;

const FIELD =
  'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 outline-none focus:border-indigo-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const MAIN_BUTTON =
  'inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-indigo-700 disabled:opacity-50';

const StepBadge: React.FC<{ step: BatchStep; made: boolean; active: boolean }> = ({ step, made, active }) => {
  const { t } = useLanguage();
  const Icon = active ? Loader2 : made ? CheckCircle2 : Circle;
  const color = active ? 'text-indigo-600 dark:text-indigo-300' : made ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400';
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold ${color}`}>
      <Icon className={`h-3.5 w-3.5 ${active ? 'animate-spin' : ''}`} />
      {t(STEP_LABEL[step])}
    </span>
  );
};

const NumberChoice: React.FC<{ label: string; numbers: number[]; value: number; disabled: boolean; onChange: (n: number) => void }> = ({ label, numbers, value, disabled, onChange }) => (
  <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
    {label}
    <select value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className={FIELD}>
      {numbers.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </select>
  </label>
);

const LanguageChoice: React.FC<{ label: string; value: ContentLanguage; onChange: (language: ContentLanguage) => void }> = ({ label, value, onChange }) => (
  <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
    {label}
    <select value={value} onChange={(e) => onChange(e.target.value as ContentLanguage)} className={FIELD}>
      <option value="tg">TJ</option>
      <option value="ru">RU</option>
      <option value="en">EN</option>
    </select>
  </label>
);

/**
 * Admin, in the assistant's chat: one or many lectures at once, new files or the course's own. Every lecture gets
 * its own lesson and AI practice with the same title. First the plan (what to make and where), then the work file by
 * file, then the check: the lessons and voice-overs the AI wrote are added only by the last button.
 */
export const LectureBatchPanel: React.FC<{
  plan: BatchPlan;
  /** The language of the voice-over. */
  language: AiLanguage;
  lessonLanguage: ContentLanguage;
  onChanged: (course: LessonCourseDetail) => void;
}> = ({ plan, language, lessonLanguage, onChanged }) => {
  const { t, language: uiLanguage } = useLanguage();
  const { course, rows, current, busy, pausing, stopping, patch, run, save, stop } = useLectureBatch(plan.course, plan.sources, onChanged);
  const [started, setStarted] = useState(false);
  const [options, setOptions] = useState<BatchOptions>(() => ({
    commands: plan.commands.filter((c) => c === 'voice' || sectionFor(c, plan.course)),
    // "6 урок" about six lectures is one for each, so the number counts only for a single lecture.
    lessonsPerLecture: plan.sources.length === 1 ? Math.min(plan.wishes.lessons ?? 1, 3) : 1,
    tasksPerLesson: Math.min(plan.wishes.tasks ?? 3, 5),
    taskLevel: plan.wishes.level,
    language,
    lessonLanguage,
    exampleLanguage: uiLanguage,
    wishes: '',
    // The button must go through all lectures by itself; an admin who wants to check first unticks it.
    autoAdd: true,
  }));
  /** Practice lessons that already have their example in the chosen language: an empty one still has to be written. */
  const ready = useApi(async () => {
    const lessons = sectionFor('practice', plan.course)?.lessons.filter((l) => rows.some((r) => sameTitle(r.title, l.title))) ?? [];
    const examples = await Promise.all(lessons.map((l) => aiApi.lessonExample(l.id, options.exampleLanguage)));
    return lessons.filter((_, i) => examples[i]).map((l) => l.id);
  }, [options.exampleLanguage]);
  const [viewed, setViewed] = useState<BatchRow | null>(null);

  const change = (part: Partial<BatchOptions>) => setOptions((o) => ({ ...o, ...part }));
  const toggle = (command: AiCommand) =>
    change({ commands: options.commands.includes(command) ? options.commands.filter((c) => c !== command) : [...options.commands, command] });
  const steps: BatchStep[] = ['lecture', ...COMMANDS.filter((c) => options.commands.includes(c))];

  const chosen = rows.filter((r) => r.selected);
  const titles = rows.filter((r) => r.file).map((r) => r.title.trim().toLowerCase());
  const titlesOk = titles.every((title, i) => title && titles.indexOf(title) === i);
  const exists = (row: BatchRow, step: BatchStep): boolean => {
    if (step === 'lecture') return row.lectureId !== null || !!lessonByTitle(lectureSection(course), row.title);
    if (step === 'lesson') return lessonsOf(course, row.title).length > 0;
    if (step === 'practice') return !!ready.data?.includes(lessonByTitle(sectionFor('practice', course), row.title)?.id ?? '');
    return !!lessonByTitle(lectureSection(course), row.title)?.narration.trim();
  };
  const toMake = (step: BatchStep) => chosen.filter((r) => !exists(r, step)).length;
  const isWaiting = (row: BatchRow) => !!row.drafts?.length || !!row.narration?.trim();
  const unfinished = chosen.some((r) => steps.some((step) => !isMade(r, step)) || r.lessonsWithoutTasks.length > 0 || (options.autoAdd && isWaiting(r)));
  const currentNumber = chosen.findIndex((r) => r.id === current?.id) + 1;
  const lessonsWaiting = rows.reduce((n, r) => n + (r.drafts?.length ?? 0), 0);
  const voicesWaiting = rows.filter((r) => r.narration?.trim()).length;
  const waiting = lessonsWaiting + voicesWaiting;
  const draftsOk = rows.every((r) => (r.drafts ?? []).every((d) => d.title.trim() && d.content.trim()));
  const has = (command: AiCommand) => options.commands.includes(command);
  const writesTasks = has('lesson') && options.tasksPerLesson > 0;
  const runner = useInstalledLanguages(writesTasks && hasCode(categoryOf(course)));
  const requests =
    (has('lesson') ? toMake('lesson') * (1 + options.lessonsPerLecture * options.tasksPerLesson) : 0) + (has('voice') ? toMake('voice') : 0) + (has('practice') ? toMake('practice') : 0);

  const patchDraft = (row: BatchRow, draft: AiLessonDraft, part: Partial<AiLessonDraft>) =>
    patch(row.id, { drafts: row.drafts!.map((d) => (d === draft ? { ...d, ...part } : d)) });

  const start = () => {
    setStarted(true);
    void run(options);
  };

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/60" aria-label={t('ai.batch.title', { n: rows.length })}>
      <header className="space-y-1">
        <h2 className="text-base font-extrabold text-slate-800 dark:text-slate-100">
          {t('ai.batch.title', { n: rows.length })} → {course.title}
        </h2>
        {!started && <p className="text-xs text-slate-600 dark:text-slate-400">{t('ai.batch.explain')}</p>}
      </header>

      {!started && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> {t('ai.batch.lecture')}
            </span>
            {COMMANDS.map((command) => {
              const missing = command !== 'voice' && !sectionFor(command, course);
              return (
                <label
                  key={command}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold ${
                    missing ? 'border-slate-200 text-slate-400 dark:border-slate-800 dark:text-slate-500' : 'cursor-pointer border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  <input type="checkbox" checked={has(command)} disabled={missing} onChange={() => toggle(command)} className="h-4 w-4 accent-indigo-600" />
                  {t(STEP_LABEL[command])}
                  {missing && ` · ${t('ai.batch.noSection')}`}
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {has('lesson') && (
              <>
                <NumberChoice label={t('ai.batch.perLecture')} numbers={LESSON_NUMBERS} value={options.lessonsPerLecture} disabled={!!busy} onChange={(n) => change({ lessonsPerLecture: n })} />
                <NumberChoice label={t('ai.batch.perLesson')} numbers={TASK_NUMBERS} value={options.tasksPerLesson} disabled={!!busy} onChange={(n) => change({ tasksPerLesson: n })} />
                <LanguageChoice label={t('ai.batch.lessonLanguage')} value={options.lessonLanguage} onChange={(lessonLanguage) => change({ lessonLanguage })} />
              </>
            )}
            {has('practice') && (
              <LanguageChoice label={t('ai.batch.practiceLanguage')} value={options.exampleLanguage} onChange={(exampleLanguage) => change({ exampleLanguage })} />
            )}
          </div>
          {has('lesson') && (
            <input value={options.wishes} onChange={(e) => change({ wishes: e.target.value })} maxLength={500} placeholder={t('ai.batch.wishes')} aria-label={t('ai.batch.wishes')} className={`${FIELD} w-full`} />
          )}
          {(has('lesson') || has('voice')) && (
            <label className="flex cursor-pointer items-start gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
              <input type="checkbox" checked={options.autoAdd} onChange={(e) => change({ autoAdd: e.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-600" />
              <span>
                {t('ai.batch.autoAdd')}
                <span className="block text-xs font-normal text-slate-600 dark:text-slate-400">{t(options.autoAdd ? 'ai.batch.autoAddOn' : 'ai.batch.autoAddOff')}</span>
              </span>
            </label>
          )}
        </div>
      )}

      {!started && writesTasks && hasCode(categoryOf(course)) && <CodeRunnerWarning runner={runner} />}

      <ol className="space-y-2">
        {rows.map((row, i) => (
          <li key={row.id} className={`space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 ${row.selected ? '' : 'opacity-60'}`}>
            <div className="flex items-center gap-2">
              {started ? (
                <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              ) : (
                <input type="checkbox" checked={row.selected} disabled={row.isEmpty} onChange={() => patch(row.id, { selected: !row.selected })} aria-label={row.title} className="h-4 w-4 shrink-0 accent-indigo-600" />
              )}
              {started || !row.file ? (
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800 dark:text-slate-100">{row.title}</span>
              ) : (
                <input value={row.title} onChange={(e) => patch(row.id, { title: e.target.value })} maxLength={MAX_LESSON_TITLE} aria-label={`${t('ai.batch.lecture')} ${i + 1}`} className={`${FIELD} min-w-0 flex-1 font-bold`} />
              )}
            </div>
            {row.isEmpty && <p className="text-xs font-bold text-amber-700 dark:text-amber-400">{t('ai.lectureEmpty')}</p>}
            {row.selected && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {steps.map((step) => (
                  <StepBadge key={step} step={step} made={isMade(row, step) || (!started && exists(row, step))} active={current?.id === row.id && current.step === step} />
                ))}
                {row.practiceId && (
                  <button type="button" onClick={() => setViewed(row)} className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300">
                    <Eye className="h-3.5 w-3.5" /> {t('example.view')}
                  </button>
                )}
              </div>
            )}
            {row.error && (
              <p role="alert" className="flex items-start gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-4 w-4 shrink-0" /> {row.error}
              </p>
            )}
            {row.notes.map((note, n) => (
              <p key={n} className="text-xs text-slate-600 dark:text-slate-400">
                {note}
              </p>
            ))}
            {row.narration?.trim() && (
              <details className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                <summary className="cursor-pointer text-xs font-extrabold text-slate-700 dark:text-slate-200">{t('ai.batch.voiceText')}</summary>
                <div className="mt-2 flex items-start gap-1">
                  <textarea value={row.narration} disabled={busy !== null} onChange={(e) => patch(row.id, { narration: e.target.value })} rows={6} aria-label={t('ai.batch.voiceText')} className={`${FIELD} w-full resize-y`} />
                  <button type="button" disabled={busy !== null} onClick={() => patch(row.id, { narration: '' })} aria-label={t('common.remove')} className="rounded p-1.5 text-slate-500 hover:text-rose-600 disabled:opacity-40">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </details>
            )}
            {(row.drafts ?? []).map((draft, n) => (
              // The list only shrinks from its start or by a press, so the place in it is a good enough key.
              <details key={n} open className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">
                <summary className="cursor-pointer text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  {t('ai.batch.lesson')}: {draft.title}
                </summary>
                <div className="mt-2 space-y-2">
                  <div className="flex items-center gap-1">
                    <input value={draft.title} disabled={busy !== null} onChange={(e) => patchDraft(row, draft, { title: e.target.value })} maxLength={MAX_LESSON_TITLE} aria-label={t('ai.batch.lesson')} className={`${FIELD} w-full font-bold`} />
                    <button type="button" disabled={busy !== null} onClick={() => patch(row.id, { drafts: row.drafts!.filter((d) => d !== draft) })} aria-label={t('common.remove')} className="rounded p-1.5 text-slate-500 hover:text-rose-600 disabled:opacity-40">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea value={draft.content} disabled={busy !== null} onChange={(e) => patchDraft(row, draft, { content: e.target.value })} rows={6} aria-label={draft.title} className={`${FIELD} w-full resize-y`} />
                </div>
              </details>
            ))}
          </li>
        ))}
      </ol>

      <footer className="flex flex-wrap items-center gap-3" aria-live="polite">
        {!started && (
          <>
            <button type="button" onClick={start} disabled={!titlesOk || chosen.length === 0} className={MAIN_BUTTON}>
              <Play className="h-4 w-4" /> {t('ai.batch.start')}
            </button>
            <span className="text-xs text-slate-600 dark:text-slate-400">{titlesOk ? t('ai.batch.requests', { n: requests }) : t('ai.batch.badTitles')}</span>
          </>
        )}
        {busy && (
          <span className="inline-flex items-center gap-2 text-sm font-bold text-indigo-700 dark:text-indigo-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            {currentNumber > 0 && `${currentNumber} / ${chosen.length} · `}
            {t(stopping ? 'ai.batch.stopping' : pausing ? 'ai.batch.pausing' : busy === 'running' ? 'ai.batch.running' : 'ai.batch.saving')}
          </span>
        )}
        {busy && !stopping && (
          <button type="button" onClick={stop} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-sm font-extrabold text-slate-700 transition hover:border-rose-400 hover:text-rose-600 dark:border-slate-700 dark:text-slate-200">
            <Square className="h-4 w-4" /> {t('ai.batch.stop')}
          </button>
        )}
        {started && !busy && unfinished && (
          <button type="button" onClick={start} className={MAIN_BUTTON}>
            <Play className="h-4 w-4" /> {t('ai.batch.resume')}
          </button>
        )}
        {started && !busy && waiting > 0 && (
          <button type="button" onClick={() => void save(options)} disabled={!draftsOk} className={MAIN_BUTTON}>
            <Plus className="h-4 w-4" /> {t('ai.batch.save', { lessons: lessonsWaiting, voices: voicesWaiting })}
          </button>
        )}
        {started && !busy && !unfinished && waiting === 0 && (
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" /> {t('ai.batch.done')}
          </span>
        )}
      </footer>

      {viewed?.practiceId && (
        <LessonExampleView
          lessonId={viewed.practiceId}
          title={viewed.title}
          load={async () => {
            const example = await aiApi.lessonExample(viewed.practiceId!, options.exampleLanguage);
            if (!example) throw new Error('The example was deleted.');
            return example;
          }}
          onClose={() => setViewed(null)}
        />
      )}
    </section>
  );
};
