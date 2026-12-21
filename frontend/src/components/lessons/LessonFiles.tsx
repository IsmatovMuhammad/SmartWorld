import React, { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, FileText, Loader2, Paperclip, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { lessonFilesApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import type { CourseLessonFile } from '../../types';

/** Same limit as the server (LessonCourseService.MaxFileBytes). */
export const MAX_LESSON_FILE_BYTES = 50 * 1024 * 1024;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const isImage = (file: { contentType: string }) => file.contentType.startsWith('image/') && file.contentType !== 'image/svg+xml';
export const isPdf = (file: { contentType: string; fileName: string }) =>
  file.contentType === 'application/pdf' || file.fileName.toLowerCase().endsWith('.pdf');

/** A PDF attached to a lesson, shown right inside the lesson, with a button to open it full screen. */
const PdfPreview: React.FC<{ file: CourseLessonFile }> = ({ file }) => {
  const { t } = useLanguage();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let objectUrl: string | null = null;
    let alive = true;
    lessonFilesApi
      .blob(file.id)
      .then((blob) => {
        if (!alive) return;
        // Mark it as a PDF whatever the server said, so the browser's PDF viewer shows it.
        objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        setUrl(objectUrl);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.id]);

  if (failed) return null;
  if (!url)
    return (
      <div className="flex h-40 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 text-sm font-bold text-slate-500 dark:bg-[#1A2142] dark:text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('lessonCourses.pdfLoading')}
      </div>
    );
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm font-bold text-slate-700 dark:text-slate-200" title={file.fileName}>
          {file.fileName}
        </p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          {t('lessonCourses.openFullScreen')}
        </a>
      </div>
      <iframe src={url} title={file.fileName} className="h-[70vh] w-full rounded-xl border border-slate-200 bg-white dark:border-[#2C3866]" />
    </div>
  );
};

/** Downloads a lesson file with the user's token and saves it under its original name. */
async function downloadLessonFile(file: CourseLessonFile) {
  const blob = await lessonFilesApi.blob(file.id);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A picture attached to a lesson, loaded with the user's token. */
const ImagePreview: React.FC<{ file: CourseLessonFile }> = ({ file }) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl: string | null = null;
    let alive = true;
    lessonFilesApi
      .blob(file.id)
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.id]);
  if (!url) return <div className="h-40 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-[#1A2142]" />;
  return <img src={url} alt={file.fileName} className="max-h-80 w-full rounded-xl object-contain bg-slate-50 dark:bg-[#0F1530]" />;
};

/**
 * The files of a lesson. With `onDelete` (admin) each row gets a remove button;
 * with `previews` (student) pictures are shown inline above the list.
 */
export const LessonFileList: React.FC<{
  files: CourseLessonFile[];
  onDelete?: (file: CourseLessonFile) => void;
  previews?: boolean;
  compact?: boolean;
}> = ({ files, onDelete, previews, compact }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  if (files.length === 0) return null;

  const download = async (file: CourseLessonFile) => {
    setLoadingId(file.id);
    try {
      await downloadLessonFile(file);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-2">
      {previews && files.filter(isPdf).map((f) => <PdfPreview key={`pdf-${f.id}`} file={f} />)}
      {previews && files.filter(isImage).map((f) => <ImagePreview key={`p-${f.id}`} file={f} />)}
      <ul className="space-y-1.5">
        {files.map((f) => (
          <li
            key={f.id}
            className={`flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 dark:border-[#2C3866] dark:bg-[#0F1530] ${compact ? 'px-2 py-1.5' : 'px-3 py-2'}`}
          >
            <FileText className="h-4 w-4 shrink-0 text-slate-400" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100" title={f.fileName}>
                {f.fileName}
              </p>
              <p className="text-[11px] text-slate-400">{formatFileSize(f.sizeBytes)}</p>
            </div>
            <button
              type="button"
              onClick={() => void download(f)}
              disabled={loadingId === f.id}
              aria-label={t('lessonCourses.downloadFile')}
              title={t('lessonCourses.downloadFile')}
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-[#232D52] dark:hover:text-white"
            >
              {loadingId === f.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(f)}
                aria-label={t('lessonCourses.removeFile')}
                title={t('lessonCourses.removeFile')}
                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

/** "Upload file" button: opens the computer's file picker and hands back the chosen files that fit the limit. */
export const FilePickButton: React.FC<{ onPick: (files: File[]) => void; disabled?: boolean; uploading?: boolean }> = ({
  onPick,
  disabled,
  uploading,
}) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          const chosen = Array.from(e.target.files ?? []);
          e.target.value = '';
          const tooBig = chosen.filter((f) => f.size > MAX_LESSON_FILE_BYTES);
          if (tooBig.length) toast(t('lessonCourses.fileTooBig', { name: tooBig[0].name }), 'error');
          const ok = chosen.filter((f) => f.size <= MAX_LESSON_FILE_BYTES && f.size > 0);
          if (ok.length) onPick(ok);
        }}
      />
      <button
        type="button"
        disabled={disabled || uploading}
        onClick={() => input.current?.click()}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 py-2 text-xs font-bold text-slate-500 transition hover:border-indigo-400 hover:text-indigo-600 disabled:opacity-60 dark:border-[#2C3866] dark:text-slate-300 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
      >
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
        {uploading ? t('lessonCourses.uploading') : t('lessonCourses.uploadFile')}
      </button>
    </>
  );
};
