import React, { useEffect, useRef, useState } from 'react';
import { Brain, CheckCircle2, ChevronDown, Code2, Database, FlaskConical, Languages, LayoutPanelLeft, ListChecks, Loader2, MonitorPlay, Play, Plus, Save, Sparkles, SquareTerminal, Trash2, Type, XCircle } from 'lucide-react';
import { Reorder } from 'framer-motion';
import { useParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { verifyExercise, writePractice } from '../../lib/practiceWriter';
import { CODE_LANGUAGES, codeLanguage as findLanguage } from '../../lib/codeLanguages';
import { hasCode } from '../../lib/courseCategories';
import { isSpokenTask } from '../../lib/studyTasks';
import { isRunnable } from '../../lib/questions';
import { useSavedState } from '../../lib/savedState';
import { SQL_DIALECTS } from '../../lib/sqlDialects';
import { useInstalledLanguages } from '../../lib/useInstalledLanguages';
import { CodeRunnerWarning } from './CodeRunnerWarning';
import type { ContentLanguage, CourseCategory, CourseLesson, ExerciseKind, LessonCourseDetail, LessonExercise, PracticeEnvironment } from '../../types';
import { ChoiceFields } from './ChoiceFields';
import { StudyTaskFields } from './StudyTaskFields';
import { practiceWindowFor } from './practiceWindowFor';
import { SortableTaskRow } from './SortableTaskRow';
import { moveItem } from '../../lib/reorder';

interface Check {
  ok: boolean;
  text: string;
}

/** What the admin chose for the AI: carried from the form of a new lesson to the lesson once it is created. */
export interface PracticeSettings {
  environment: PracticeEnvironment;
  kind: ExerciseKind | 'auto';
  dialect: string;
  codeLanguage: string;
  count: number;
  deep: boolean;
  language: ContentLanguage;
}

const NO_TASKS: LessonExercise[] = [];
const ALL_KINDS = ['sql', 'code', 'text'] as const;
const LANGUAGE_KINDS = ['word', 'sentence', 'choice', 'text'] as const;
/** A cluster practises like at the exam: no cards and nothing is read aloud. */
const CLUSTER_KINDS = ['sentence', 'choice', 'text'] as const;

const DEFAULT_SETTINGS: PracticeSettings = {
  environment: 'editor',
  kind: 'sql',
  dialect: 'postgresql',
  codeLanguage: 'python',
  count: 5,
  deep: true,
  language: 'ru',
};

const defaultLanguage = (kind: ExerciseKind) => (kind === 'sql' ? 'postgresql' : kind === 'code' ? 'python' : '');

const blank = (kind: ExerciseKind, environment: PracticeEnvironment): LessonExercise => ({
  kind,
  codeLanguage: defaultLanguage(kind),
  environment,
  difficulty: 1,
  prompt: '',
  setup: '',
  solution: '',
  hint: '',
});

const field =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-indigo-400 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-white';
const mono = `${field} font-mono text-[12px] leading-relaxed`;
const small = 'rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-bold text-slate-700 dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-200';
const chip = (on: boolean) =>
  `rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${on ? 'bg-indigo-600 text-white' : 'border border-slate-300 text-slate-700 hover:border-indigo-400 dark:border-[#2C3866] dark:text-slate-300'}`;

/**
 * Admin and SuperAdmin, inside a lesson: the practice. The admin chooses where the student works
 * (Online Code Editor, IDE or Code Playground) and what (SQL in one of five dialects, a programming language or questions);
 * the neural network writes the tasks from easy to hard. Every task it writes is run in the browser at once, and a
 * broken one is sent back to the AI with its error to be fixed.
 * For a lesson that is not created yet (lesson = null) the tasks are only collected; the AI needs a saved lesson, so
 * its button creates the lesson first (onCreate) and the writing goes on there (settings + autoStart).
 */
export const LessonExercisesEditor: React.FC<{
  /** Outside programming there are cards, sentences, tests and questions: no code, SQL or code editors. */
  category: CourseCategory;
  lesson: CourseLesson | null;
  onChanged?: (course: LessonCourseDetail) => void;
  /** New lesson: the tasks typed so far. */
  onItems?: (items: LessonExercise[]) => void;
  /** New lesson: create it with its tasks; with settings, the AI then writes tasks for it. */
  onCreate?: (settings?: PracticeSettings) => void;
  creating?: boolean;
  /** Tasks that are not saved yet, to begin with. */
  initialItems?: LessonExercise[];
  settings?: PracticeSettings;
  autoStart?: boolean;
  onStarted?: () => void;
}> = ({ category, lesson, onChanged, onItems, onCreate, creating = false, initialItems, settings, autoStart, onStarted }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const rowsWord = (n: number) => t('practice.rows', { n });
  const savedItems = lesson?.exercises ?? NO_TASKS;
  const [items, setItems] = useState<LessonExercise[]>(initialItems ?? savedItems);
  const [checks, setChecks] = useState<Record<number, Check | 'running'>>({});
  /** The tasks shown in full; the others are one line each. */
  const [opened, setOpened] = useState<number[]>([]);
  const toggle = (i: number) => setOpened((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);

  /** Kept for the whole course: a C# course and an SQL course each remember their own. */
  const { courseId: courseId } = useParams();
  const [chosen, setChosen] = useSavedState<PracticeSettings>(
    `practice_settings_${courseId}`,
    () => settings ?? DEFAULT_SETTINGS,
    () => settings === undefined,
  );
  const withCode = hasCode(category);
  const withVoice = category === 'languages';
  const kinds: readonly ExerciseKind[] = withCode ? ALL_KINDS : withVoice ? LANGUAGE_KINDS : CLUSTER_KINDS;
  const kind = withCode ? chosen.kind : (kinds.find((k) => k === chosen.kind) ?? 'auto');
  const kindName = (k: ExerciseKind) =>
    k === 'sql' ? 'SQL' : k === 'code' ? t('exercises.kindCode') : k === 'choice' ? t('exercises.kindChoice') : k === 'word' || k === 'sentence' ? t(`exercises.kind.${k}`) : t('practice.kindText');
  const { environment, dialect, codeLanguage, count, deep, language } = chosen;
  const choose = (part: Partial<PracticeSettings>) => setChosen((old) => ({ ...old, ...part }));
  const runner = useInstalledLanguages(withCode && (kind === 'code' || kind === 'auto'));
  const { canRun } = runner;
  const missing = kind === 'code' && canRun && !canRun(codeLanguage) ? findLanguage(codeLanguage) : undefined;
  const [generating, setGenerating] = useState(false);
  const [genLog, setGenLog] = useState<{ ok?: boolean; text: string }[]>([]);
  const dirty = !!lesson && JSON.stringify(items.map(strip)) !== JSON.stringify(savedItems.map(strip));

  const shownRef = useRef(savedItems);
  useEffect(() => {
    if (shownRef.current === savedItems) return;
    shownRef.current = savedItems;
    setItems(savedItems);
  }, [savedItems]);

  useEffect(() => onItems?.(items), [items]);

  const startedRef = useRef(false);
  useEffect(() => {
    if (!autoStart || startedRef.current) return;
    startedRef.current = true;
    onStarted?.();
    void generate();
  }, [autoStart]);

  /** Tasks have no id of their own, and a dragged one must be told from the others: each gets a number once. */
  const idsRef = useRef({ next: 1, of: new WeakMap<LessonExercise, number>() });
  const idOf = (item: LessonExercise) => {
    const ids = idsRef.current;
    const id = ids.of.get(item) ?? ids.next++;
    ids.of.set(item, id);
    return id;
  };

  const update = (i: number, patch: Partial<LessonExercise>) => {
    const changed = { ...items[i], ...patch };
    idsRef.current.of.set(changed, idOf(items[i])); // An edited task is a new object but still the same task.
    setItems((list) => list.map((x, j) => (j === i ? changed : x)));
    setChecks((c) => {
      const next = { ...c };
      delete next[i];
      return next;
    });
  };
  const remove = (i: number) => {
    setItems((list) => list.filter((_, j) => j !== i));
    setOpened((o) => o.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)));
    setChecks({});
  };

  // Results of checks are kept by place in the list, so nothing moves while one is on its way.
  const canMove = items.length > 1 && !generating && !saving && !creating && !Object.values(checks).includes('running');
  /** Changes the order; open tasks and check results move together with their task. */
  const arrange = (places: number[]) => {
    // places[new place] = old place
    setItems(places.map((old) => items[old]));
    setOpened((o) => o.map((old) => places.indexOf(old)));
    setChecks((c) => Object.fromEntries(Object.entries(c).map(([old, result]) => [places.indexOf(Number(old)), result])));
  };
  const move = (from: number, to: number) => arrange(moveItem(items.map((_, i) => i), from, to));

  const check = async (i: number, item: LessonExercise) => {
    setChecks((c) => ({ ...c, [i]: 'running' }));
    const r = await verifyExercise(item, rowsWord);
    setChecks((c) => ({ ...c, [i]: { ok: r.ok, text: r.text } }));
  };

  const log = (text: string, ok?: boolean) => setGenLog((l) => [...l, { text, ok }]);

  /**
   * Writes the set from easy to hard; every task is checked in the browser and fixed once if broken.
   * The working tasks are saved at once, so the students get them even if the admin closes the lesson
   * (its own "Save" button stores only the title and text).
   */
  const generate = async () => {
    if (!lesson) {
      onCreate?.(chosen);
      return;
    }
    setGenerating(true);
    setGenLog([]);
    const before = items.some((x) => !x.prompt.trim() || !x.solution.trim()) ? savedItems : items;
    const first = items.length;
    let added = 0;
    const { tasks, checks: results } = await writePractice(
      {
        lessonId: lesson.id,
        count,
        kind,
        codeLanguage: kind === 'sql' ? dialect : kind === 'code' ? codeLanguage : undefined,
        environment,
        deep,
        language,
      },
      rowsWord,
      (e) => {
        if (e.type === 'writing') log(t('exercises.gen.writing', { n: e.from === e.to ? e.from : `${e.from}–${e.to}`, total: e.total }));
        else if (e.type === 'fixing') log(t('exercises.gen.fixing', { n: e.n, error: e.error }), false);
        else if (e.type === 'works') log(t('exercises.gen.works', { n: e.n }), true);
        else if (e.type === 'broken') log(t('ai.term.practiceDropped', { n: e.n }), false);
        else log(e.text, false);
      },
      (task, result) => {
        const at = first + added++;
        setItems((list) => [...list, task]);
        if (isRunnable(task)) setChecks((c) => ({ ...c, [at]: { ok: result.ok, text: result.text } }));
      },
    );
    const working = tasks.filter((_, i) => results[i].ok);
    if (working.length) {
      try {
        onChanged?.(await adminApi.setLessonExercises(lesson.id, [...before, ...working]));
        setChecks({});
        log(t('exercises.gen.saved', { n: working.length }), true);
        toast(t('exercises.gen.saved', { n: working.length }), 'success');
      } catch (err) {
        log(extractApiError(err), false);
        toast(extractApiError(err), 'error');
      }
    } else {
      toast(t('exercises.gen.none'), 'error');
    }
    setGenerating(false);
  };

  const save = async () => {
    if (!lesson) return;
    const empty = items.findIndex((x) => !x.prompt.trim() || !x.solution.trim());
    if (empty >= 0) {
      setOpened((o) => [...o.filter((x) => x !== empty), empty]);
      toast(t('exercises.fillAll', { n: empty + 1 }), 'error');
      return;
    }
    setSaving(true);
    try {
      onChanged?.(await adminApi.setLessonExercises(lesson.id, items));
      toast(t('exercises.saved'), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const environments: { id: PracticeEnvironment; title: string; text: string; icon: React.ReactNode }[] = [
    { id: 'editor', title: 'Online Code Editor', text: t('exercises.env.editor'), icon: <Code2 className="h-5 w-5" /> },
    { id: 'ide', title: 'IDE', text: t('exercises.env.ide'), icon: <LayoutPanelLeft className="h-5 w-5" /> },
    { id: 'playground', title: 'Code Playground', text: t('exercises.env.playground'), icon: <FlaskConical className="h-5 w-5" /> },
  ];

  const Preview = practiceWindowFor(items, category);
  /** A new word is in the same language as the ones before it. */
  const taughtLanguage = withVoice ? items.find(isSpokenTask)?.codeLanguage || 'en' : '';

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-[#2C3866] dark:bg-[#0B1130]">
      <div className="flex flex-wrap items-center gap-2">
        <SquareTerminal className="h-4 w-4 text-slate-700 dark:text-slate-300" />
        <span className="flex-1 text-xs font-extrabold uppercase tracking-wide text-slate-700 dark:text-slate-200">
          {t('practice.title')}
          {savedItems.length > 0 && (
            <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              {t('practice.count', { n: savedItems.length })}
            </span>
          )}
        </span>
        {lesson && items.length > 0 && (
          <button type="button" onClick={() => setPreview(true)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-white dark:border-[#2C3866] dark:text-slate-200 dark:hover:bg-white/5">
            <MonitorPlay className="h-3.5 w-3.5" />
            {t('exercises.preview')}
          </button>
        )}
      </div>

      {/* The neural network writes tasks from the lesson's text and PDF. */}
      <div className="space-y-4 rounded-xl border border-indigo-200 bg-white p-3 sm:p-4 dark:border-indigo-500/30 dark:bg-[#0F1530]">
        <p className="flex items-center gap-2 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
          <Sparkles className="h-4 w-4 shrink-0" />
          {t(withCode ? 'exercises.gen.title' : withVoice ? 'exercises.gen.titleStudy' : 'exercises.gen.titleCluster')}
        </p>

        {withCode && <div className="@container">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('exercises.gen.where')}</p>
          <div className="grid gap-2 @lg:grid-cols-3">
            {environments.map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() => choose({ environment: env.id })}
                className={`flex min-w-0 flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                  environment === env.id
                    ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/30 dark:bg-indigo-500/10'
                    : 'border-slate-200 hover:border-indigo-300 dark:border-[#2C3866]'
                }`}
              >
                <span className="flex items-center gap-2 text-[13px] font-extrabold leading-tight text-slate-800 dark:text-white">
                  <span className="shrink-0 text-indigo-600 dark:text-indigo-300">{env.icon}</span>
                  {env.title}
                </span>
                <span className="text-[11px] leading-snug text-slate-600 dark:text-slate-400">{env.text}</span>
              </button>
            ))}
          </div>
        </div>}

        {withCode && <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('exercises.gen.what')}</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => choose({ kind: 'sql' })} className={chip(kind === 'sql')}>
              SQL
            </button>
            <button type="button" onClick={() => choose({ kind: 'code' })} className={chip(kind === 'code')}>
              {t('exercises.kindCode')}
            </button>
            <button type="button" onClick={() => choose({ kind: 'text' })} className={chip(kind === 'text')}>
              {t('practice.kindText')}
            </button>
            <button type="button" onClick={() => choose({ kind: 'auto' })} className={chip(kind === 'auto')}>
              {t('exercises.kindAuto')}
            </button>
          </div>
          {kind === 'sql' && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-slate-500">{t('exercises.gen.dialect')}</span>
              {SQL_DIALECTS.map((d) => (
                <button key={d.id} type="button" onClick={() => choose({ dialect: d.id })} className={chip(dialect === d.id)}>
                  {d.name}
                </button>
              ))}
              {dialect !== 'postgresql' && <p className="w-full text-[11px] text-slate-500">{t('exercises.gen.dialectNote')}</p>}
            </div>
          )}
          {kind === 'code' && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-slate-500">{t('exercises.gen.language')}</span>
              {CODE_LANGUAGES.map((l) => (
                <button key={l.id} type="button" onClick={() => choose({ codeLanguage: l.id })} className={`${chip(codeLanguage === l.id)} ${canRun && !canRun(l.id) ? 'opacity-50' : ''}`}>
                  {l.name}
                </button>
              ))}
              {missing && runner.problem !== 'noAnswer' && (
                <p className="w-full text-[11px] font-bold text-amber-700 dark:text-amber-300">
                  {t('exercises.gen.notInstalled', { name: missing.name, site: missing.site ?? '' })}
                </p>
              )}
            </div>
          )}
        </div>}

        {!withCode && (
          <div className="flex flex-wrap gap-1.5">
              <button type="button" aria-pressed={kind === 'auto'} onClick={() => choose({ kind: 'auto' })} className={chip(kind === 'auto')}>
                {t('exercises.kindMix')}
              </button>
            {kinds.map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => choose({ kind: k })} className={chip(kind === k)}>
                {kindName(k)}
              </button>
            ))}
          </div>
        )}

        {/* Python, JavaScript and SQL need no server, so only what does is warned about. */}
        {(kind === 'auto' || (missing && runner.problem === 'noAnswer')) && <CodeRunnerWarning runner={runner} />}

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            {t('exercises.howMany')}
            <select value={count} onChange={(e) => choose({ count: Number(e.target.value) })} className={small}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={deep} onChange={(e) => choose({ deep: e.target.checked })} className="h-4 w-4 accent-indigo-600" />
            <Brain className="h-3.5 w-3.5 text-indigo-500" />
            {t('exercises.gen.deep')}
          </label>
          <select value={language} onChange={(e) => choose({ language: e.target.value as ContentLanguage })} className={`${small} uppercase`} aria-label="language">
            <option value="tg">TJ</option>
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
          <button
            type="button"
            onClick={() => void generate()}
            disabled={generating || creating || !!missing}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {generating ? t('exercises.generating') : t('exercises.generate')}
          </button>
        </div>
        <p className="text-[11px] text-slate-500">{t(deep ? 'exercises.gen.deepNote' : 'exercises.gen.fastNote')}</p>
        {genLog.length > 0 && (
          <div className="max-h-40 space-y-0.5 overflow-y-auto rounded-lg bg-slate-950 p-2 font-mono text-[11px]">
            {genLog.map((l, i) => (
              <p key={i} className={l.ok === true ? 'text-emerald-400' : l.ok === false ? 'text-rose-400' : 'text-slate-300'}>
                {l.text}
              </p>
            ))}
            {generating && (
              <p className="flex items-center gap-1.5 text-amber-300">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t('exercises.gen.wait')}
              </p>
            )}
          </div>
        )}
      </div>

      {items.length === 0 && <p className="text-xs text-slate-600 dark:text-slate-400">{t(withCode ? 'exercises.hint' : 'exercises.hintQuestions')}</p>}

      {items.length > 0 && (
        <Reorder.Group as="div" axis="y" values={items.map(idOf)} onReorder={(ids: number[]) => arrange(ids.map((id) => items.findIndex((x) => idOf(x) === id)))} className="space-y-3">
          {items.map((item, i) => {
            const state = checks[i];
            const open = opened.includes(i);
            const levelKey = item.difficulty === 3 ? 'hard' : item.difficulty === 2 ? 'medium' : 'easy';
            const languages = item.kind === 'sql' ? SQL_DIALECTS.map((d) => ({ id: d.id, name: d.name })) : item.kind === 'code' ? CODE_LANGUAGES : [];
            return (
              <SortableTaskRow key={idOf(item)} id={idOf(item)} index={i} count={items.length} canMove={canMove} open={open} onMove={move}>
                {(handle) => (
                  <>
                    <div className="flex items-start gap-1.5">
                      {handle}
                      {open ? (
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-[#0F1530]">
                            {/* A course moved here from programming may still have its code tasks. */}
                            {(isRunnable(item) ? ALL_KINDS : kinds).map((k) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => update(i, { kind: k, codeLanguage: isSpokenTask({ kind: k }) ? taughtLanguage : defaultLanguage(k), ...(k === 'choice' || item.kind === 'choice' ? { setup: '', solution: '' } : {}) })}
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                                  item.kind === k ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {k === 'sql' ? <Database className="h-3 w-3" /> : k === 'code' ? <Code2 className="h-3 w-3" /> : k === 'choice' ? <ListChecks className="h-3 w-3" /> : isSpokenTask({ kind: k }) ? <Languages className="h-3 w-3" /> : <Type className="h-3 w-3" />}
                                {kindName(k)}
                              </button>
                            ))}
                          </div>
                          {languages.length > 0 && (
                            <select value={item.codeLanguage} onChange={(e) => update(i, { codeLanguage: e.target.value })} className={small} aria-label={t('exercises.gen.language')}>
                              {languages.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.name}
                                </option>
                              ))}
                            </select>
                          )}
                          {isRunnable(item) && (
                            <select value={item.environment} onChange={(e) => update(i, { environment: e.target.value as PracticeEnvironment })} className={small} aria-label={t('exercises.gen.where')}>
                              <option value="editor">Online Code Editor</option>
                              <option value="ide">IDE</option>
                              <option value="playground">Code Playground</option>
                            </select>
                          )}
                          <select value={item.difficulty} onChange={(e) => update(i, { difficulty: Number(e.target.value) })} className={small} aria-label={t('exercises.level')}>
                            <option value={1}>{t('practice.level.easy')}</option>
                            <option value={2}>{t('practice.level.medium')}</option>
                            <option value={3}>{t('practice.level.hard')}</option>
                          </select>
                        </div>
                      ) : (
                        <button type="button" onClick={() => toggle(i)} aria-expanded={false} className="flex h-7 min-w-0 flex-1 items-center gap-2 text-left">
                          <span className="shrink-0 rounded-md bg-indigo-50 px-1.5 max-sm:hidden py-0.5 text-[10px] font-extrabold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                            {kindName(item.kind)}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-slate-800 dark:text-white">{item.prompt || t('exercises.prompt')}</span>
                          {state === 'running' ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" />
                          ) : (
                            state && (state.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" /> : <XCircle className="h-4 w-4 shrink-0 text-rose-500" />)
                          )}
                          <span className="shrink-0 text-[11px] font-bold text-slate-500 max-sm:hidden dark:text-slate-400">{t(`practice.level.${levelKey}`)}</span>
                        </button>
                      )}
                      <button type="button" onClick={() => remove(i)} className="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40" aria-label={t('common.delete')}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggle(i)}
                        aria-expanded={open}
                        aria-label={t(open ? 'ai.term.collapse' : 'ai.term.edit')}
                        title={t(open ? 'ai.term.collapse' : 'ai.term.edit')}
                        className="shrink-0 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={3} />
                      </button>
                    </div>
                    {open && (
                      <>
                        {isSpokenTask(item) ? <StudyTaskFields item={item} onChange={(patch) => update(i, patch)} /> : <>
                        <textarea value={item.prompt} onChange={(e) => update(i, { prompt: e.target.value })} rows={2} placeholder={t('exercises.prompt')} className={field} />
                        {isRunnable(item) && (
                          <textarea
                            value={item.setup}
                            onChange={(e) => update(i, { setup: e.target.value })}
                            rows={4}
                            placeholder={item.kind === 'sql' ? t('exercises.setup') : t('exercises.starter')}
                            className={mono}
                            spellCheck={false}
                          />
                        )}
                        {item.kind === 'choice' ? <ChoiceFields item={item} name={`choice-${lesson?.id ?? 'new'}-${idOf(item)}`} onChange={(patch) => update(i, patch)} /> : <textarea
                          value={item.solution}
                          onChange={(e) => update(i, { solution: e.target.value })}
                          rows={item.kind === 'code' ? 5 : 2}
                          placeholder={item.kind === 'sql' ? t('exercises.solutionSql') : item.kind === 'code' ? t('exercises.solutionCode') : t('exercises.solutionText')}
                          className={mono}
                          spellCheck={false}
                        />}
                        <input value={item.hint} onChange={(e) => update(i, { hint: e.target.value })} placeholder={t('exercises.hintField')} className={field} />
                        </>}
                        {isRunnable(item) && (
                          <div className="space-y-1.5">
                            <button
                              type="button"
                              onClick={() => void check(i, item)}
                              disabled={state === 'running' || !item.solution.trim()}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/20"
                            >
                              {state === 'running' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                              {t('exercises.check')}
                            </button>
                            {state && state !== 'running' && (
                              <div className={`rounded-lg p-2 ${state.ok ? 'bg-black' : 'bg-rose-950/80'}`}>
                                <p className={`mb-1 inline-flex items-center gap-1 text-[11px] font-bold ${state.ok ? 'text-emerald-400' : 'text-rose-300'}`}>
                                  {state.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                                  {state.ok ? t('exercises.checkOk') : t('exercises.checkBad')}
                                </p>
                                <pre className="max-h-40 overflow-auto whitespace-pre font-mono text-[11px] text-slate-200">{state.text}</pre>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </SortableTaskRow>
            );
          })}
        </Reorder.Group>
      )}

      <div className="flex flex-wrap gap-2">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setOpened((o) => [...o, items.length]);
              setItems((l) => [...l, { ...blank(k, environment), ...(isSpokenTask({ kind: k }) ? { codeLanguage: taughtLanguage } : {}) }]);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-white dark:border-[#2C3866] dark:text-slate-200 dark:hover:bg-white/5"
          >
            <Plus className="h-3.5 w-3.5" />
            {k === 'sql' ? t('exercises.addSql') : k === 'code' ? t('exercises.addCode') : k === 'choice' ? t('exercises.addChoice') : isSpokenTask({ kind: k }) ? kindName(k) : t('exercises.addText')}
          </button>
        ))}
      </div>

      {!lesson && items.length > 0 && (
        <button
          type="button"
          onClick={() => onCreate?.()}
          disabled={creating}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {t('exercises.addWithLesson', { n: items.length })}
        </button>
      )}

      {dirty && (
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {t('exercises.save')}
        </button>
      )}

      {lesson && preview && <Preview lesson={{ ...lesson, exercises: items }} saving={false} onClose={() => setPreview(false)} />}
    </div>
  );
};

/** Compares only what the admin edits. */
function strip(x: LessonExercise) {
  return {
    kind: x.kind,
    codeLanguage: x.codeLanguage,
    environment: x.environment,
    difficulty: x.difficulty,
    prompt: x.prompt,
    setup: x.setup,
    solution: x.solution,
    hint: x.hint,
  };
}
