import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Download, FileText, GalleryVertical, Loader2, Maximize2, Minimize2, NotebookText, Sparkles, SquareTerminal, X } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { useLanguage } from '../../context/LanguageContext';
import { lessonFilesApi } from '../../lib/api';
import type { CourseLesson, CourseLessonFile } from '../../types';
import { ListenButton } from './LessonNarration';
import { LessonText } from './LessonText';
import { LessonFileList, isPdf } from './LessonFiles';

// The version mark gives the worker a new address: browsers that cached it when the server sent it with a
// wrong type (fixed in nginx.conf) fetch it again instead of reusing the broken copy.
pdfjs.GlobalWorkerOptions.workerSrc = `${workerUrl}?v=2`;

const GREEN = '#6C63FF';
const GREEN_DARK = '#4F46E5';

/** Downloads a lesson PDF with the user's token and opens it with pdf.js. */
function usePdf(file: CourseLessonFile | undefined) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!file) return;
    let alive = true;
    let loaded: PDFDocumentProxy | null = null;
    setDoc(null);
    setFailed(false);
    lessonFilesApi
      .blob(file.id)
      .then(async (blob) => {
        loaded = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
        if (!alive) return void loaded.destroy();
        setDoc(loaded);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      void loaded?.destroy();
    };
  }, [file?.id]);
  return { doc, failed };
}

/** Renders a page into a canvas at the given CSS size (sharp on high-density screens). */
function useRenderPage(doc: PDFDocumentProxy, page: number, box: { w: number; h: number }, canvas: React.RefObject<HTMLCanvasElement | null>) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!box.w || !box.h) return;
    let task: RenderTask | null = null;
    let cancelled = false;
    void doc.getPage(page).then((p) => {
      const el = canvas.current;
      if (cancelled || !el) return;
      const base = p.getViewport({ scale: 1 });
      const scale = Math.min(box.w / base.width, box.h / base.height);
      const ratio = window.devicePixelRatio || 1;
      const viewport = p.getViewport({ scale: scale * ratio });
      // Draw off screen first, so the old slide stays until the new one is complete.
      const off = document.createElement('canvas');
      off.width = Math.floor(viewport.width);
      off.height = Math.floor(viewport.height);
      task = p.render({ canvas: off, viewport });
      task.promise
        .then(() => {
          if (cancelled) return;
          el.width = off.width;
          el.height = off.height;
          el.style.width = `${Math.floor(viewport.width / ratio)}px`;
          el.style.height = `${Math.floor(viewport.height / ratio)}px`;
          el.getContext('2d')?.drawImage(off, 0, 0);
          setReady(true);
        })
        .catch(() => undefined);
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page, box.w, box.h, canvas]);
  return ready;
}

/** The big slide: as large as the stage allows, fading in on each page turn. */
const Slide: React.FC<{ doc: PDFDocumentProxy; page: number }> = ({ doc, page }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setBox({ w: Math.floor(entry.contentRect.width), h: Math.floor(entry.contentRect.height) }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const ready = useRenderPage(doc, page, box, canvasRef);
  return (
    <div ref={boxRef} className="absolute inset-0 flex items-center justify-center">
      <canvas
        ref={canvasRef}
        className={`rounded-2xl bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.75)] ring-1 ring-white/10 transition-opacity duration-300 ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
};

/** A small page preview in the side rail; drawn only once it scrolls into view. */
const Thumb: React.FC<{ doc: PDFDocumentProxy; page: number; active: boolean; onClick: () => void }> = ({ doc, page, active, onClick }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: '200px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [active]);
  const ready = useRenderPage(doc, page, visible ? { w: 152, h: 100 } : { w: 0, h: 0 }, canvasRef);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={String(page)}
      aria-current={active ? 'page' : undefined}
      className={`group relative flex w-full flex-col items-center gap-1.5 rounded-2xl p-2 transition ${active ? 'bg-white/10' : 'hover:bg-white/5'}`}
    >
      <div
        className={`flex h-[100px] w-[152px] items-center justify-center overflow-hidden rounded-xl transition ${
          active ? 'ring-[3px] ring-[#6C63FF] ring-offset-2 ring-offset-[#101833]' : 'ring-1 ring-white/10 group-hover:ring-white/30'
        }`}
      >
        <canvas ref={canvasRef} className={`bg-white transition-opacity ${ready ? 'opacity-100' : 'opacity-0'}`} />
      </div>
      <span
        className={`min-w-[26px] rounded-full px-2 text-[11px] font-black tabular-nums ${active ? 'bg-[#6C63FF] text-white' : 'text-slate-400'}`}
      >
        {page}
      </span>
    </button>
  );
};

/**
 * A lesson that has a lecture PDF, opened almost full screen: navy frame, a rail of page previews,
 * the slide as large as it fits with arrows on its sides, and the page counter and "Я выучил" below.
 */
export const LectureViewer: React.FC<{
  lesson: CourseLesson;
  saving: boolean;
  /** The button on the right of the footer: finishes the lesson; for a finished one, goes on to the next. */
  onDone: () => void;
  /** Opens the AI example of the lecture. */
  onExample?: () => void;
  /** For a finished lesson with practice tasks: opens them again. */
  onPracticeAgain?: () => void;
  onClose: () => void;
}> = ({ lesson, saving, onDone, onExample, onPracticeAgain, onClose }) => {
  const { t } = useLanguage();
  const pdfs = lesson.files.filter(isPdf);
  const others = lesson.files.filter((f) => !isPdf(f));
  const hasNotes = lesson.content.trim().length > 0 || others.length > 0;
  const [pdfId, setPdfId] = useState(pdfs[0]?.id ?? '');
  const current = pdfs.find((f) => f.id === pdfId) ?? pdfs[0];
  const { doc, failed } = usePdf(current);
  const [page, setPage] = useState(1);
  const [railOpen, setRailOpen] = useState(true);
  const [notesOpen, setNotesOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const total = doc?.numPages ?? 0;
  const atEnd = total > 0 && page >= total;

  useEffect(() => setPage(1), [current?.id]);

  const go = useCallback((delta: number) => setPage((p) => Math.min(Math.max(1, p + delta), total || 1)), [total]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) onClose();
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        go(1);
      }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
      if (e.key === 'Home') setPage(1);
      if (e.key === 'End' && total) setPage(total);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose, total]);

  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.body.style.overflow = overflow;
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frameRef.current?.requestFullscreen();
  };

  const download = async (file: CourseLessonFile) => {
    const url = URL.createObjectURL(await lessonFilesApi.blob(file.id));
    const a = document.createElement('a');
    a.href = url;
    a.download = file.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const headerButton = (active = false) =>
    `flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-bold transition ${
      active ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;
  const sideArrow =
    'absolute top-1/2 z-10 hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15 backdrop-blur-md transition hover:scale-105 hover:bg-white/20 disabled:pointer-events-none disabled:opacity-0 md:flex';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050914]/80 backdrop-blur-md sm:p-5" onClick={onClose}>
      <div
        ref={frameRef}
        role="dialog"
        aria-modal="true"
        aria-label={lesson.title}
        onClick={(e) => e.stopPropagation()}
        className={`relative flex h-full w-full max-w-[1600px] flex-col overflow-hidden bg-[#0B1226] text-white shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10 ${fullscreen ? '' : 'sm:rounded-[28px]'}`}
        style={{
          fontFamily: "'Nunito', sans-serif",
          backgroundImage:
            'radial-gradient(1200px 500px at 50% -10%, rgba(88,204,2,0.10), transparent 60%), radial-gradient(900px 600px at 110% 110%, rgba(99,102,241,0.14), transparent 60%)',
        }}
      >
        {/* Header. On a phone the buttons go to a second line, so the title keeps its place. */}
        <div className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-4 max-sm:flex-wrap sm:px-6">
          <div
            className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white sm:flex"
            style={{ background: `linear-gradient(160deg, #8B84FF, ${GREEN})`, boxShadow: `0 10px 24px -12px ${GREEN_DARK}` }}
          >
            <FileText className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-black leading-tight sm:text-xl">{lesson.title}</h3>
            <div className="mt-0.5 flex min-w-0 items-center gap-2 text-xs font-bold text-slate-400">
              {pdfs.length > 1 ? (
                <div className="flex gap-1 overflow-x-auto">
                  {pdfs.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPdfId(f.id)}
                      className={`shrink-0 rounded-md px-2 py-0.5 transition ${f.id === current?.id ? 'bg-white/15 text-white' : 'hover:text-white'}`}
                    >
                      {f.fileName}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="truncate">{current?.fileName}</span>
              )}
              {total > 0 && (
                <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">
                  {t('lessonCourses.pageCount', { n: total })}
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 max-sm:order-last max-sm:w-full max-sm:flex-wrap">
            {onExample && (
              <button
                type="button"
                onClick={onExample}
                className="mr-1 inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-500/25 px-3 text-xs font-extrabold text-indigo-100 transition hover:bg-indigo-500/40"
              >
                <Sparkles className="h-4 w-4" />
                {t('example.open')}
              </button>
            )}
            {lesson.narration && <ListenButton text={lesson.narration} language={lesson.narrationLanguage} variant="dark" className="mr-1" />}
            <button type="button" onClick={() => setRailOpen((o) => !o)} className={`${headerButton(railOpen)} hidden lg:flex`} title={t('lessonCourses.pages')}>
              <GalleryVertical className="h-4 w-4" />
              <span className="hidden xl:inline">{t('lessonCourses.pages')}</span>
            </button>
            {hasNotes && (
              <button type="button" onClick={() => setNotesOpen((o) => !o)} className={headerButton(notesOpen)} aria-label={t('lessonCourses.lessonNotes')}>
                <NotebookText className="h-4 w-4" />
                <span className="hidden xl:inline">{t('lessonCourses.lessonNotes')}</span>
              </button>
            )}
            <span className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />
            {current && (
              <button type="button" onClick={() => void download(current)} className={headerButton()} title={t('lessonCourses.download')} aria-label={t('lessonCourses.download')}>
                <Download className="h-[18px] w-[18px]" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              className={`${headerButton()} max-sm:hidden`}
              title={t('lessonCourses.openFullScreen')}
              aria-label={t('lessonCourses.openFullScreen')}
            >
              {fullscreen ? <Minimize2 className="h-[18px] w-[18px]" /> : <Maximize2 className="h-[18px] w-[18px]" />}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-200 transition hover:bg-rose-500 hover:text-white sm:h-10 sm:w-10"
            title={t('common.close')}
            aria-label={t('common.close')}
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        {/* Progress through the lecture */}
        <div className="mx-4 h-1.5 shrink-0 overflow-hidden rounded-full bg-white/10 sm:mx-6">
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{ width: total ? `${(page / total) * 100}%` : '0%', background: `linear-gradient(90deg, ${GREEN}, #A5B4FC)` }}
          />
        </div>

        <div className="relative flex min-h-0 flex-1 gap-4 p-3 sm:p-5">
          {/* Page previews */}
          {railOpen && doc && (
            <nav
              aria-label={t('lessonCourses.pages')}
              className="hidden w-[184px] shrink-0 space-y-1 overflow-y-auto rounded-3xl bg-[#101833] p-2 ring-1 ring-white/5 [scrollbar-color:rgba(255,255,255,0.15)_transparent] [scrollbar-width:thin] lg:block"
            >
              {Array.from({ length: total }, (_, i) => (
                <Thumb key={i} doc={doc} page={i + 1} active={page === i + 1} onClick={() => setPage(i + 1)} />
              ))}
            </nav>
          )}

          {/* Stage */}
          <div className="relative min-w-0 flex-1">
            {failed ? (
              <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-400">{t('lessonCourses.pdfFailed')}</div>
            ) : doc ? (
              <>
                <div className="absolute inset-0 md:inset-x-20">
                  <Slide doc={doc} page={page} />
                </div>
                <button type="button" onClick={() => go(-1)} disabled={page <= 1} className={`${sideArrow} left-1`} aria-label={t('lessonCourses.prevPage')}>
                  <ChevronLeft className="h-7 w-7" strokeWidth={3} />
                </button>
                <button type="button" onClick={() => go(1)} disabled={atEnd} className={`${sideArrow} right-1`} aria-label={t('lessonCourses.nextPage')}>
                  <ChevronRight className="h-7 w-7" strokeWidth={3} />
                </button>
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm font-bold text-slate-400">
                <Loader2 className="h-8 w-8 animate-spin" style={{ color: GREEN }} />
                {t('lessonCourses.pdfLoading')}
              </div>
            )}
          </div>

          {/* Lesson text and other files */}
          {hasNotes && notesOpen && (
            <aside className="flex shrink-0 flex-col gap-4 overflow-y-auto rounded-3xl bg-[#101833] p-5 ring-1 ring-white/5 max-sm:absolute max-sm:inset-3 max-sm:z-20 sm:w-80">
              <p className="text-xs font-black uppercase tracking-wider text-slate-400">{t('lessonCourses.lessonNotes')}</p>
              {lesson.content.trim() && (
                <LessonText text={lesson.content} className="text-slate-200" />
              )}
              {others.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-black uppercase tracking-wider text-slate-400">{t('lessonCourses.files')}</p>
                  <LessonFileList files={others} previews />
                </div>
              )}
            </aside>
          )}
        </div>

        {/* Footer: page counter in the middle, finishing the lesson on the right. */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/5 bg-[#0E1530]/80 px-4 py-3 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:px-6">
          <p className="hidden items-center gap-2 text-xs font-bold text-slate-400 sm:flex">
            <kbd className="rounded-md bg-white/10 px-1.5 py-0.5 font-sans text-[11px] text-slate-200">←</kbd>
            <kbd className="rounded-md bg-white/10 px-1.5 py-0.5 font-sans text-[11px] text-slate-200">→</kbd>
            {t('lessonCourses.pageKeysHint')}
          </p>
          <div className="col-start-2 flex items-center gap-1 max-sm:grow max-sm:justify-between rounded-2xl bg-white/[0.06] p-1 ring-1 ring-white/10">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={page <= 1}
              aria-label={t('lessonCourses.prevPage')}
              className="flex h-11 w-11 items-center justify-center rounded-xl sm:h-9 sm:w-9 text-white transition hover:bg-white/10 disabled:opacity-25 disabled:hover:bg-transparent"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={3} />
            </button>
            <span className="min-w-14 text-center sm:min-w-[84px] text-sm font-black tabular-nums">
              {total ? page : '–'} <span className="font-bold text-slate-500">/ {total || '–'}</span>
            </span>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={atEnd || !total}
              aria-label={t('lessonCourses.nextPage')}
              className="flex h-11 w-11 items-center justify-center rounded-xl sm:h-9 sm:w-9 text-white transition hover:bg-white/10 disabled:opacity-25 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={3} />
            </button>
          </div>
          <div className="col-start-3 flex justify-end gap-2 whitespace-nowrap max-sm:grow max-sm:*:flex-1 max-sm:*:justify-center max-sm:*:px-4">
            {lesson.isCompleted && onPracticeAgain && lesson.exercises.length > 0 && (
              <button
                type="button"
                onClick={onPracticeAgain}
                className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#6C63FF] px-5 text-sm font-black uppercase tracking-wide text-white transition hover:bg-[#7F78FF]"
              >
                <SquareTerminal className="h-4 w-4" strokeWidth={2.5} />
                {t('practice.openAgain')}
              </button>
            )}
            {lesson.isCompleted ? (
              <button type="button" onClick={onDone} title={t('lessonCourses.toNext')} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 text-sm font-black uppercase tracking-wide text-amber-950 shadow-[0_8px_20px_-10px_#B7791F] transition hover:brightness-105 active:scale-[0.98]">
                <Check className="h-4 w-4" strokeWidth={3.5} />
                {t('lessonCourses.done')}
                <ChevronRight className="h-4 w-4" strokeWidth={3.5} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onDone}
                disabled={saving}
                className={`inline-flex h-11 items-center gap-2 rounded-2xl px-6 text-sm font-black uppercase tracking-wide text-white transition-[transform,box-shadow] active:scale-[0.98] active:shadow-none disabled:opacity-60 ${atEnd ? 'animate-pulse' : ''}`}
                style={{ background: `linear-gradient(180deg, #7F78FF, ${GREEN})`, boxShadow: `0 10px 24px -12px ${GREEN_DARK}` }}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : lesson.exercises.length > 0 ? (
                  <SquareTerminal className="h-4 w-4" strokeWidth={2.5} />
                ) : (
                  <Check className="h-4 w-4" strokeWidth={3.5} />
                )}
                {/* With practice tasks the lesson is learned after the terminal, so the button leads there. */}
                {lesson.exercises.length > 0 ? t('practice.open') : t('lessonCourses.markDone')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
