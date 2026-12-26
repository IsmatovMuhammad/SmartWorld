import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, Loader2, Sparkles, Trash2, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { aiApi, tutorApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import type { ContentLanguage, LessonExample } from '../../types';
import { LessonExampleView, runExample } from './LessonExampleView';

export type ExampleLanguage = ContentLanguage;

/**
 * Admin and SuperAdmin, inside a lesson: the example the AI writes and explains for the students. It is saved as soon as
 * it is written; the admin looks at it as a student does, and can have it written again or delete it.
 * In a lesson that does not exist yet (lessonId is null) the button first creates the lesson.
 */
export const LessonExamplePanel: React.FC<{
  lessonId: string | null;
  title: string;
  /** New lesson: creates it, and the AI then writes the example in this language. */
  onCreate?: (language: ExampleLanguage) => void;
  creating?: boolean;
  /** The lesson was just created with this button: write the example at once. */
  autoWrite?: ExampleLanguage;
  onStarted?: () => void;
}> = ({ lessonId, title, onCreate, creating = false, autoWrite, onStarted }) => {
  const { t, language: uiLanguage } = useLanguage();
  const { toast } = useToast();
  const [language, setLanguage] = useState<ExampleLanguage>(autoWrite ?? uiLanguage);
  const [example, setExample] = useState<LessonExample | null>(null);
  const [busy, setBusy] = useState<'loading' | 'writing' | 'voicing' | 'deleting' | null>('loading');
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState(false);

  const started = useRef(false);

  useEffect(() => {
    if (lessonId === null) {
      setBusy(null);
      return;
    }
    if (autoWrite) {
      if (!started.current) {
        started.current = true;
        onStarted?.();
        void write();
      }
      return;
    }
    let current = true;
    setBusy('loading');
    setExample(null);
    setCheck(null);
    aiApi
      .lessonExample(lessonId, language)
      .then((saved) => current && setExample(saved))
      .catch((err) => current && toast(extractApiError(err), 'error'))
      .finally(() => current && setBusy(null));
    return () => {
      current = false;
    };
  }, [lessonId, language]);

  const write = async () => {
    if (lessonId === null) {
      onCreate?.(language);
      return;
    }
    setBusy('writing');
    setCheck(null);
    try {
      const written = await aiApi.writeLessonExample(lessonId, language);
      setExample(written);
      toast(t('example.saved'), 'success');
      if (written.codeLanguage !== 'text') {
        const result = await runExample(written);
        setCheck({ ok: result.ok, text: result.ok ? t('example.works') : `${t('example.broken')} ${result.error.message}` });
      }
      setBusy('voicing');
      await makeVoice(written);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setBusy(null);
    }
  };

  /** Makes the voice now, so the first student does not wait for it. Without it the computer's own voice reads. */
  const makeVoice = async (written: LessonExample) => {
    try {
      await tutorApi.exampleVoice(written.lessonId, written.language);
      toast(t('example.voiceReady'), 'success');
    } catch (err) {
      toast(`${t('example.voiceFailed')} ${extractApiError(err)}`, 'error');
    }
  };

  const remove = async () => {
    if (lessonId === null) return;
    setBusy('deleting');
    try {
      await aiApi.deleteLessonExample(lessonId, language);
      setExample(null);
      setCheck(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setBusy(null);
    }
  };

  const outline =
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-white disabled:opacity-60 dark:border-[#2C3866] dark:text-slate-200 dark:hover:bg-white/5';

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-[#2C3866] dark:bg-[#0B1130]">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
        <span className="flex-1 text-xs font-extrabold uppercase tracking-wide text-slate-700 dark:text-slate-200">{t('example.title')}</span>
        {example && (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{t('example.ready')}</span>
        )}
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">{t(example ? 'example.adminReady' : 'example.adminNone')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as ExampleLanguage)}
          disabled={busy === 'writing' || busy === 'voicing'}
          aria-label={t('example.language')}
          className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-bold text-slate-700 dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-200"
        >
          <option value="ru">RU</option>
          <option value="tg">TJ</option>
          <option value="en">EN</option>
        </select>
        <button
          type="button"
          onClick={() => void write()}
          disabled={busy !== null || creating}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {busy === 'writing' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {t(busy === 'writing' ? 'example.writing' : example ? 'example.rewrite' : 'example.write')}
        </button>
        {example && (
          <>
            <button type="button" onClick={() => setPreview(true)} disabled={busy !== null && busy !== 'voicing'} className={outline}>
              <Eye className="h-3.5 w-3.5" />
              {t('example.view')}
            </button>
            <button type="button" onClick={() => void remove()} disabled={busy !== null} className={outline}>
              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
              {t('common.delete')}
            </button>
          </>
        )}
      </div>
      {busy === 'voicing' && (
        <p className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-300">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('example.voicing')}
        </p>
      )}
      {check && (
        <p className={`flex items-start gap-1.5 text-xs font-bold ${check.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
          {check.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
          {check.text}
        </p>
      )}
      {preview && example && lessonId && <LessonExampleView lessonId={lessonId} title={title} load={() => Promise.resolve(example)} onClose={() => setPreview(false)} />}
    </div>
  );
};
