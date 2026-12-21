import React, { useEffect, useState } from 'react';
import { Brain, CheckCircle2, Code2, Database, FlaskConical, LayoutPanelLeft, Loader2, MonitorPlay, Play, Plus, Save, Sparkles, SquareTerminal, Trash2, Type, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { verifyExercise, writePractice } from '../../lib/practiceWriter';
import { SQL_DIALECTS } from '../../lib/sqlDialects';
import type { AiLanguage, CourseLesson, ExerciseKind, LessonCourseDetail, LessonExercise, PracticeEnvironment } from '../../types';
import { LessonPractice } from './LessonPractice';

interface Check {
  ok: boolean;
  text: string;
}

const CODE_LANGUAGES = [
  { id: 'python', name: 'Python' },
  { id: 'javascript', name: 'JavaScript' },
];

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
 * (Online Code Editor, IDE or Code Playground) and what (SQL in one of five dialects, Python, JavaScript or questions);
 * the neural network writes the tasks from easy to hard. Every task it writes is run in the browser at once, and a
 * broken one is sent back to the AI with its error to be fixed.
 */
export const LessonExercisesEditor: React.FC<{
  lesson: CourseLesson;
  onChanged: (course: LessonCourseDetail) => void;
}> = ({ lesson, onChanged }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const rowsWord = (n: number) => t('practice.rows', { n });
  const [items, setItems] = useState<LessonExercise[]>(lesson.exercises);
  const [checks, setChecks] = useState<Record<number, Check | 'running'>>({});
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);

  const [environment, setEnvironment] = useState<PracticeEnvironment>('editor');
  const [kind, setKind] = useState<ExerciseKind | 'auto'>('sql');
  const [dialect, setDialect] = useState('postgresql');
  const [codeLanguage, setCodeLanguage] = useState('python');
  const [count, setCount] = useState(5);
  const [deep, setDeep] = useState(true);
  const [language, setLanguage] = useState<AiLanguage>('ru');
  const [generating, setGenerating] = useState(false);
  const [genLog, setGenLog] = useState<{ ok?: boolean; text: string }[]>([]);
  const dirty = JSON.stringify(items.map(strip)) !== JSON.stringify(lesson.exercises.map(strip));

  useEffect(() => setItems(lesson.exercises), [lesson.exercises]);

  const update = (i: number, patch: Partial<LessonExercise>) => {
    setItems((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    setChecks((c) => {
      const next = { ...c };
      delete next[i];
      return next;
    });
  };
  const remove = (i: number) => {
    setItems((list) => list.filter((_, j) => j !== i));
    setChecks({});
  };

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
    setGenerating(true);
    setGenLog([]);
    const before = items.some((x) => !x.prompt.trim() || !x.solution.trim()) ? lesson.exercises : items;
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
        if (e.type === 'writing') log(t('exercises.gen.writing', { from: e.from, to: e.to, total: e.total }));
        else if (e.type === 'fixing') log(t('exercises.gen.fixing', { n: e.n, error: e.error }), false);
        else if (e.type === 'works') log(t('exercises.gen.works', { n: e.n }), true);
        else if (e.type === 'broken') log(t('ai.term.practiceDropped', { n: e.n }), false);
        else log(e.text, false);
      },
      (task, result) => {
        const at = first + added++;
        setItems((list) => [...list, task]);
        if (task.kind !== 'text') setChecks((c) => ({ ...c, [at]: { ok: result.ok, text: result.text } }));
      },
    );
    const working = tasks.filter((_, i) => results[i].ok);
    if (working.length) {
      try {
        onChanged(await adminApi.setLessonExercises(lesson.id, [...before, ...working]));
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
    const empty = items.findIndex((x) => !x.prompt.trim() || !x.solution.trim());
    if (empty >= 0) {
      toast(t('exercises.fillAll', { n: empty + 1 }), 'error');
      return;
    }
    setSaving(true);
    try {
      onChanged(await adminApi.setLessonExercises(lesson.id, items));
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

  return (
    <div className="space-y-3 rounded-xl border border-slate-300 bg-slate-50 p-3 dark:border-[#2C3866] dark:bg-[#0B1130]">
      <div className="flex flex-wrap items-center gap-2">
        <SquareTerminal className="h-4 w-4 text-slate-700 dark:text-slate-300" />
        <span className="flex-1 text-xs font-extrabold uppercase tracking-wide text-slate-700 dark:text-slate-200">
          {t('practice.title')}
          {lesson.exercises.length > 0 && (
            <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              {t('practice.count', { n: lesson.exercises.length })}
            </span>
          )}
        </span>
        {items.length > 0 && (
          <button type="button" onClick={() => setPreview(true)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-white dark:border-[#2C3866] dark:text-slate-200 dark:hover:bg-white/5">
            <MonitorPlay className="h-3.5 w-3.5" />
            {t('exercises.preview')}
          </button>
        )}
      </div>

      {/* The neural network writes tasks from the lesson's text and PDF. */}
      <div className="space-y-3 rounded-xl border border-indigo-200 bg-white p-3 dark:border-indigo-500/30 dark:bg-[#0F1530]">
        <p className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
          <Sparkles className="h-4 w-4" />
          {t('exercises.gen.title')}
        </p>

        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('exercises.gen.where')}</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {environments.map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() => setEnvironment(env.id)}
                className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition ${
                  environment === env.id
                    ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/30 dark:bg-indigo-500/10'
                    : 'border-slate-200 hover:border-indigo-300 dark:border-[#2C3866]'
                }`}
              >
                <span className="flex items-center gap-1.5 text-sm font-extrabold text-slate-800 dark:text-white">
                  <span className="text-indigo-600 dark:text-indigo-300">{env.icon}</span>
                  {env.title}
                </span>
                <span className="text-[11px] leading-snug text-slate-600 dark:text-slate-400">{env.text}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('exercises.gen.what')}</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setKind('sql')} className={chip(kind === 'sql')}>
              SQL
            </button>
            <button type="button" onClick={() => setKind('code')} className={chip(kind === 'code')}>
              {t('exercises.kindCode')}
            </button>
            <button type="button" onClick={() => setKind('text')} className={chip(kind === 'text')}>
              {t('practice.kindText')}
            </button>
            <button type="button" onClick={() => setKind('auto')} className={chip(kind === 'auto')}>
              {t('exercises.kindAuto')}
            </button>
          </div>
          {kind === 'sql' && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-slate-500">{t('exercises.gen.dialect')}</span>
              {SQL_DIALECTS.map((d) => (
                <button key={d.id} type="button" onClick={() => setDialect(d.id)} className={chip(dialect === d.id)}>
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
                <button key={l.id} type="button" onClick={() => setCodeLanguage(l.id)} className={chip(codeLanguage === l.id)}>
                  {l.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            {t('exercises.howMany')}
            <select value={count} onChange={(e) => setCount(Number(e.target.value))} className={small}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={deep} onChange={(e) => setDeep(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
            <Brain className="h-3.5 w-3.5 text-indigo-500" />
            {t('exercises.gen.deep')}
          </label>
          <select value={language} onChange={(e) => setLanguage(e.target.value as AiLanguage)} className={`${small} uppercase`} aria-label="language">
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
          <button
            type="button"
            onClick={() => void generate()}
            disabled={generating}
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

      {items.length === 0 && <p className="text-xs text-slate-600 dark:text-slate-400">{t('exercises.hint')}</p>}

      {items.map((item, i) => {
        const state = checks[i];
        const languages = item.kind === 'sql' ? SQL_DIALECTS.map((d) => ({ id: d.id, name: d.name })) : item.kind === 'code' ? CODE_LANGUAGES : [];
        return (
          <div key={i} className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-[#2C3866] dark:bg-[#121A3A]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-[11px] font-extrabold text-white dark:bg-white/10">{i + 1}</span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-[#0F1530]">
                {(['sql', 'code', 'text'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => update(i, { kind: k, codeLanguage: defaultLanguage(k) })}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                      item.kind === k ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {k === 'sql' ? <Database className="h-3 w-3" /> : k === 'code' ? <Code2 className="h-3 w-3" /> : <Type className="h-3 w-3" />}
                    {k === 'sql' ? 'SQL' : k === 'code' ? t('exercises.kindCode') : t('practice.kindText')}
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
              {item.kind !== 'text' && (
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
              <span className="flex-1" />
              <button type="button" onClick={() => remove(i)} className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40" aria-label={t('common.delete')}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <textarea value={item.prompt} onChange={(e) => update(i, { prompt: e.target.value })} rows={2} placeholder={t('exercises.prompt')} className={field} />
            {item.kind !== 'text' && (
              <textarea
                value={item.setup}
                onChange={(e) => update(i, { setup: e.target.value })}
                rows={4}
                placeholder={item.kind === 'sql' ? t('exercises.setup') : t('exercises.starter')}
                className={mono}
                spellCheck={false}
              />
            )}
            <textarea
              value={item.solution}
              onChange={(e) => update(i, { solution: e.target.value })}
              rows={item.kind === 'code' ? 5 : 2}
              placeholder={item.kind === 'sql' ? t('exercises.solutionSql') : item.kind === 'code' ? t('exercises.solutionCode') : t('exercises.solutionText')}
              className={mono}
              spellCheck={false}
            />
            <input value={item.hint} onChange={(e) => update(i, { hint: e.target.value })} placeholder={t('exercises.hintField')} className={field} />
            {item.kind !== 'text' && (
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
          </div>
        );
      })}

      <div className="flex flex-wrap gap-2">
        {(['sql', 'code', 'text'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setItems((l) => [...l, blank(k, environment)])}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-white dark:border-[#2C3866] dark:text-slate-200 dark:hover:bg-white/5"
          >
            <Plus className="h-3.5 w-3.5" />
            {k === 'sql' ? t('exercises.addSql') : k === 'code' ? t('exercises.addCode') : t('exercises.addText')}
          </button>
        ))}
      </div>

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

      {preview && <LessonPractice lesson={{ ...lesson, exercises: items }} saving={false} onClose={() => setPreview(false)} />}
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
