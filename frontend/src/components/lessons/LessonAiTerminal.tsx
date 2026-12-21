import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Play, Plus, TerminalSquare, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi, aiApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { practiceCountFromWishes, writePractice } from '../../lib/practiceWriter';
import type { AiLanguage, AiLessonDraft, CourseSection, LessonCourseDetail } from '../../types';
import { AiLanguageSwitch, AiStatusPill, useAiStatus } from '../../pages/admin/AdminAiAssistantPage';

type LogLine = { kind: 'cmd' | 'info' | 'ok' | 'err'; text: string };

interface DraftRow extends AiLessonDraft {
  selected: boolean;
  editing: boolean;
}

const OWN_TOPIC = '__own__';
/** Practice tasks per lesson when the wishes do not say how many. */
const DEFAULT_PRACTICE = 3;

/**
 * Admin and SuperAdmin, on a course page: a terminal where the local neural network writes lessons
 * from a lecture of the course (its text and PDF) or from a topic typed in. The admin checks and edits
 * the suggested lessons, then adds them to the open section in one click.
 */
export const LessonAiTerminal: React.FC<{
  course: LessonCourseDetail;
  section: CourseSection;
  onChanged: (course: LessonCourseDetail) => void;
}> = ({ course, section, onChanged }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const status = useAiStatus();
  const lectures = useMemo(
    () => course.sections.flatMap((s) => s.lessons.filter((l) => l.content.trim() || l.files.length > 0)),
    [course],
  );
  const [source, setSource] = useState<string>(() => lectures[0]?.id ?? OWN_TOPIC);
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState<AiLanguage>('ru');
  const [instruction, setInstruction] = useState('');
  /** The wishes of the last run: they also say how many practice tasks each lesson gets. */
  const wishesRef = useRef('');
  const [log, setLog] = useState<LogLine[]>([]);
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [running, setRunning] = useState(false);
  const [adding, setAdding] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    setElapsed(0);
    const id = window.setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [log, running]);

  const write = (line: LogLine) => setLog((l) => [...l, line]);
  const sourceTitle = lectures.find((l) => l.id === source)?.title;

  const run = async () => {
    if (running || adding) return;
    const own = source === OWN_TOPIC;
    if (own && !topic.trim()) {
      write({ kind: 'err', text: t('ai.term.needTopic') });
      return;
    }
    const from = own ? `"${topic.trim().slice(0, 40)}${topic.trim().length > 40 ? '…' : ''}"` : `"${sourceTitle}"`;
    write({
      kind: 'cmd',
      text: `ai lessons --from ${from} --lang ${language}${instruction.trim() ? ` --ask "${instruction.trim()}"` : ''}`,
    });
    wishesRef.current = instruction;
    setRunning(true);
    const started = Date.now();
    try {
      const result = await aiApi.generateLessons({
        sourceLessonId: own ? undefined : source,
        sourceText: own ? topic : undefined,
        instruction: instruction.trim() || undefined,
        language,
      });
      setDrafts(result.map((d) => ({ ...d, selected: true, editing: false })));
      write({ kind: 'ok', text: t('ai.term.done', { n: result.length, s: Math.round((Date.now() - started) / 1000) }) });
    } catch (err) {
      write({ kind: 'err', text: extractApiError(err) });
    } finally {
      setRunning(false);
    }
  };

  /** Students practise in every lesson: the AI writes tasks for each added lesson, checks them and saves the working ones. */
  const addPractice = async (lessonId: string, title: string, count: number) => {
    write({ kind: 'cmd', text: `ai practice --lesson "${title}" --count ${count}` });
    const { tasks, checks } = await writePractice(
      { lessonId, count, kind: 'auto', environment: 'editor', deep: true, language },
      (n) => t('practice.rows', { n }),
      (e) => {
        if (e.type === 'writing') write({ kind: 'info', text: t('exercises.gen.writing', { from: e.from, to: e.to, total: e.total }) });
        else if (e.type === 'fixing') write({ kind: 'err', text: t('exercises.gen.fixing', { n: e.n, error: e.error }) });
        else if (e.type === 'works') write({ kind: 'ok', text: t('exercises.gen.works', { n: e.n }) });
        else if (e.type === 'broken') write({ kind: 'err', text: t('ai.term.practiceDropped', { n: e.n }) });
        else write({ kind: 'err', text: e.text });
      },
    );
    const working = tasks.filter((_, i) => checks[i].ok);
    if (!working.length) {
      write({ kind: 'err', text: t('ai.term.practiceNone', { title }) });
      return;
    }
    onChanged(await adminApi.setLessonExercises(lessonId, working));
    write({ kind: 'ok', text: t('ai.term.practiceSaved', { n: working.length, title }) });
  };

  const addSelected = async () => {
    const chosen = drafts.filter((d) => d.selected && d.title.trim());
    if (!chosen.length || adding) return;
    setAdding(true);
    write({ kind: 'cmd', text: `lessons add --section "${section.title}" --count ${chosen.length}` });
    const practice = practiceCountFromWishes(wishesRef.current) ?? DEFAULT_PRACTICE;
    const added: { id: string; title: string }[] = [];
    try {
      let known = new Set(section.lessons.map((l) => l.id));
      for (const d of chosen) {
        const updated = await adminApi.addCourseLesson(section.id, { title: d.title.trim(), content: d.content.trim() });
        onChanged(updated);
        const lessons = updated.sections.find((s) => s.id === section.id)?.lessons ?? [];
        const lesson = lessons.find((l) => !known.has(l.id));
        known = new Set(lessons.map((l) => l.id));
        if (lesson) added.push({ id: lesson.id, title: lesson.title });
        write({ kind: 'ok', text: `+ ${d.title.trim()}` });
      }
      setDrafts((all) => all.filter((d) => !(d.selected && d.title.trim())));
      write({ kind: 'ok', text: t('ai.term.added', { n: added.length, section: section.title }) });
      if (practice > 0) {
        write({ kind: 'info', text: t('ai.term.practiceStart', { n: practice }) });
        for (const lesson of added) await addPractice(lesson.id, lesson.title, practice);
        write({ kind: 'ok', text: t('ai.term.practiceDone') });
      }
    } catch (err) {
      write({ kind: 'err', text: extractApiError(err) });
    } finally {
      setAdding(false);
    }
  };

  const patch = (i: number, change: Partial<DraftRow>) => setDrafts((all) => all.map((d, j) => (j === i ? { ...d, ...change } : d)));
  const selectedCount = drafts.filter((d) => d.selected).length;

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-left font-mono text-sm text-slate-300 shadow-[0_10px_24px_-12px_#0f172a] transition hover:border-emerald-500/60"
      >
        <TerminalSquare className="h-5 w-5 text-emerald-400" />
        <span className="flex-1">
          <span className="text-emerald-400">$</span> {t('ai.term.open')}
        </span>
        <ChevronDown className="h-4 w-4 text-slate-500 transition group-hover:text-emerald-400" />
      </button>
    );

  const field = 'rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100 outline-none focus:border-emerald-500';

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 font-mono text-sm text-slate-200 shadow-[0_18px_40px_-20px_#0f172a]">
      <div className="flex items-center gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
        <div className="flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-rose-500/80" />
          <span className="h-3 w-3 rounded-full bg-amber-400/80" />
          <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
        </div>
        <span className="flex-1 truncate text-xs text-slate-400">smartworld-ai — {course.title}</span>
        <AiStatusPill status={status} />
        <button type="button" onClick={() => setOpen(false)} aria-label={t('common.close')} className="text-slate-500 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-500">{t('ai.term.source')}</span>
            <select value={source} onChange={(e) => setSource(e.target.value)} className={field}>
              {lectures.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                  {l.files.some((f) => f.contentType === 'application/pdf' || f.fileName.toLowerCase().endsWith('.pdf')) ? ' (PDF)' : ''}
                </option>
              ))}
              <option value={OWN_TOPIC}>{t('ai.term.ownTopic')}</option>
            </select>
          </label>
        </div>

        {source === OWN_TOPIC && (
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={3}
            placeholder={t('ai.term.topicPlaceholder')}
            className={`${field} w-full resize-y`}
          />
        )}

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-500">{t('ai.term.language')}</span>
          <AiLanguageSwitch value={language} onChange={setLanguage} dark />
        </div>

        <div ref={logRef} className="max-h-56 min-h-24 space-y-1 overflow-y-auto rounded-xl bg-black/40 p-3 text-[13px] leading-relaxed">
          {log.length === 0 && !running && <p className="text-slate-500">{t('ai.term.welcome')}</p>}
          {log.map((l, i) => (
            <p
              key={i}
              className={`whitespace-pre-wrap break-words ${
                l.kind === 'cmd' ? 'text-slate-100' : l.kind === 'ok' ? 'text-emerald-400' : l.kind === 'err' ? 'text-rose-400' : 'text-slate-400'
              }`}
            >
              {l.kind === 'cmd' && <span className="text-emerald-400">$ </span>}
              {l.text}
            </p>
          ))}
          {running && (
            <p className="flex items-center gap-2 text-amber-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('ai.term.working', { s: elapsed })}
            </p>
          )}
        </div>

        <form
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 focus-within:border-emerald-500"
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <span className="text-emerald-400">$</span>
          <input
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder={t('ai.term.promptPlaceholder')}
            className="flex-1 bg-transparent py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-600"
          />
          <button
            type="submit"
            disabled={running || adding}
            className="my-1.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-50"
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {t('ai.term.run')}
          </button>
        </form>

        {drafts.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">{t('ai.term.review')}</p>
            {drafts.map((d, i) => (
              <div key={i} className={`rounded-xl border p-3 transition ${d.selected ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-slate-800 opacity-60'}`}>
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={() => patch(i, { selected: !d.selected })}
                    aria-label={t('ai.term.select')}
                    className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                      d.selected ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-600'
                    }`}
                  >
                    {d.selected && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">{String(i + 1).padStart(2, '0')}</span>
                      <input
                        value={d.title}
                        onChange={(e) => patch(i, { title: e.target.value })}
                        maxLength={120}
                        className="flex-1 bg-transparent font-sans text-sm font-bold text-white outline-none"
                      />
                      <button type="button" onClick={() => patch(i, { editing: !d.editing })} className="text-xs text-emerald-400 hover:text-emerald-300">
                        {d.editing ? t('ai.term.collapse') : t('ai.term.edit')}
                      </button>
                    </div>
                    {d.editing ? (
                      <textarea
                        value={d.content}
                        onChange={(e) => patch(i, { content: e.target.value })}
                        rows={7}
                        className={`${field} w-full resize-y font-sans`}
                      />
                    ) : (
                      <p className="line-clamp-2 font-sans text-xs leading-relaxed text-slate-400">{d.content}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button type="button" onClick={() => setDrafts([])} disabled={adding} className="rounded-lg px-3 py-2 text-xs text-slate-400 hover:text-white">
                {t('ai.term.clear')}
              </button>
              <button
                type="button"
                onClick={() => void addSelected()}
                disabled={adding || selectedCount === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-50"
              >
                {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                {t('ai.term.add', { n: selectedCount, section: section.title })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
