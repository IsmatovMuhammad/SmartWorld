import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Lock, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { CourseLesson, CourseLessonFile, LessonCourse, LessonCourseDetail, LessonCoursePayload } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { FormTextarea } from '../ui/PageParts';
import leoImage from '../../assets/leo.png';
import { HexNode, PathAction, PathCard, PathRoad, PathRow, PathStatus } from '../path/PathParts';
import { FilePickButton, LessonFileList, formatFileSize } from './LessonFiles';
import { NarrationPanel } from './LessonNarration';
import { LessonExercisesEditor } from './LessonExercisesEditor';
import { COURSE_ICON_PRESETS, COURSE_IMAGE_TYPES, CourseIconGlyph, CourseImage, LocalImage, MAX_COURSE_IMAGE_BYTES } from './CourseImage';
import { useToast } from '../../context/ToastContext';

export const LESSON_COURSE_COLORS = ['#6C63FF', '#0EA5E9', '#14B8A6', '#F97316', '#F43F5E', '#8B5CF6', '#EC4899', '#64748B'];

/** A darker shade of a #RRGGBB color, for the 3D "button" shadow under nodes. */
export function shade(hex: string, factor = 0.78): string {
  const n = parseInt(hex.replace('#', ''), 16);
  if (Number.isNaN(n)) return hex;
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const GreenButton: React.FC<{ onClick?: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#6C63FF] px-4 text-xs font-bold text-white shadow-[0_8px_20px_-10px_#4F46E5] transition-[transform,box-shadow,background-color] duration-100 hover:bg-[#7F78FF] active:scale-[0.98] active:shadow-none focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6C63FF]/30"
  >
    {children}
    <ArrowRight className="h-3.5 w-3.5" />
  </button>
);

const CARD =
  'group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:border-[#232D52] dark:bg-[#141C36] dark:hover:border-[#2C3866]';

/** A course card on the Lessons page: icon, title, progress and "Open". Admins also get edit and delete. */
export const LessonCourseCard: React.FC<{
  course: LessonCourse;
  onOpen: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showProgress?: boolean;
}> = ({ course, onOpen, onEdit, onDelete, showProgress }) => {
  const { t } = useLanguage();
  return (
    <div className={CARD}>
      <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl" style={{ backgroundColor: `${course.color}22` }}>
        {course.hasImage ? (
          <CourseImage courseId={course.id} version={course.imageVersion} alt={course.title} className="h-full w-full rounded-2xl" />
        ) : (
          <span
            className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl text-white"
            style={{ backgroundColor: course.color, boxShadow: `0 10px 24px -12px ${shade(course.color)}` }}
          >
            <CourseIconGlyph value={course.emoji} />
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <div className="min-w-0 w-full">
          <h3 className="truncate text-base font-bold leading-tight text-slate-900 dark:text-white">{course.title}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-500 dark:text-slate-400">
            {course.description || t('lessonCourses.defaultDesc')}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            {showProgress
              ? t('lessonCourses.progress', { done: course.completedLessons, total: course.lessonCount })
              : t('lessonCourses.lessonCount', { n: course.lessonCount })}
          </p>
        </div>
        <GreenButton onClick={onOpen}>{t('lessonCourses.open')}</GreenButton>
      </div>
      {(onEdit || onDelete) && (
        <div className="absolute right-2 top-2 flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={t('common.edit')}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1A2142] dark:hover:text-white"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={t('common.delete')}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/** The big "+" card that creates a new course. */
export const AddLessonCourseCard: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('lessonCourses.addCourse')}
      className="flex min-h-[130px] items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/50 text-slate-400 transition hover:-translate-y-0.5 hover:border-slate-400 hover:text-slate-600 dark:border-[#2C3866] dark:bg-[#141C36] dark:text-slate-400 dark:hover:border-slate-400 dark:hover:text-white"
    >
      <Plus className="h-14 w-14" strokeWidth={3} />
    </button>
  );
};

export interface LessonCourseForm extends LessonCoursePayload {
  id?: string;
  /**
   * The icon: 'none' uses the preset emoji, 'existing' keeps the picture the course already has,
   * a File is a picture chosen on this computer that is uploaded on save.
   */
  image: 'none' | 'existing' | File;
  /** The course already has an uploaded picture (edit only). */
  hadImage?: boolean;
  imageVersion?: string | null;
}

/** Create or edit a course: title, description, emoji and color. */
const ICON_TILE =
  'relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border-2 text-3xl transition hover:-translate-y-0.5';

/** Nine ready pictures to pick from, and a tenth tile that takes a picture from this computer. */
const IconPicker: React.FC<{ form: LessonCourseForm; onChange: (form: LessonCourseForm) => void }> = ({ form, onChange }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const input = React.useRef<HTMLInputElement>(null);
  const usesPicture = form.image !== 'none';
  const color = form.color ?? LESSON_COURSE_COLORS[0];
  const ring = (selected: boolean) =>
    selected ? { borderColor: color, boxShadow: `0 0 0 3px ${color}55` } : undefined;

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">{t('lessonCourses.fieldIcon')}</p>
      <div className="grid grid-cols-5 gap-2">
        {COURSE_ICON_PRESETS.map((emoji) => {
          const selected = !usesPicture && form.emoji === emoji;
          return (
            <button
              key={emoji}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ ...form, emoji, image: 'none' })}
              className={`${ICON_TILE} border-slate-200 bg-slate-50 dark:border-[#2C3866] dark:bg-[#0F1530]`}
              style={ring(selected)}
            >
              <CourseIconGlyph value={emoji} variant="badge" className="h-11 w-11" />
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={usesPicture}
          onClick={() => input.current?.click()}
          title={t('lessonCourses.uploadPicture')}
          aria-label={t('lessonCourses.uploadPicture')}
          className={`${ICON_TILE} border-dashed border-slate-300 bg-white text-slate-400 hover:text-slate-600 dark:border-[#2C3866] dark:bg-[#0F1530]`}
          style={ring(usesPicture)}
        >
          {form.image instanceof File ? (
            <LocalImage file={form.image} alt="" className="h-full w-full" />
          ) : form.image === 'existing' && form.id ? (
            <CourseImage courseId={form.id} version={form.imageVersion} alt="" className="h-full w-full" />
          ) : (
            <Upload className="h-6 w-6" />
          )}
        </button>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('lessonCourses.iconHint')}</p>
      <input
        ref={input}
        type="file"
        accept={COURSE_IMAGE_TYPES.join(',')}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (!COURSE_IMAGE_TYPES.includes(file.type)) return toast(t('lessonCourses.pictureType'), 'error');
          if (file.size > MAX_COURSE_IMAGE_BYTES) return toast(t('lessonCourses.pictureTooBig'), 'error');
          onChange({ ...form, image: file });
        }}
      />
    </div>
  );
};

export const LessonCourseFormModal: React.FC<{
  form: LessonCourseForm | null;
  saving: boolean;
  onChange: (form: LessonCourseForm) => void;
  onSubmit: () => void;
  onClose: () => void;
}> = ({ form, saving, onChange, onSubmit, onClose }) => {
  const { t } = useLanguage();
  return (
    <Modal open={form !== null} onClose={onClose} title={form?.id ? t('lessonCourses.editCourse') : t('lessonCourses.addCourse')}>
      {form && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <Input label={t('lessonCourses.fieldTitle')} value={form.title} maxLength={120} required autoFocus onChange={(e) => onChange({ ...form, title: e.target.value })} />
          <FormTextarea
            label={t('lessonCourses.fieldDescription')}
            value={form.description ?? ''}
            maxLength={500}
            onChange={(e) => onChange({ ...form, description: e.target.value })}
          />
          <IconPicker form={form} onChange={onChange} />
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">{t('lessonCourses.fieldColor')}</p>
            <div className="flex flex-wrap gap-2">
              {LESSON_COURSE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...form, color: c })}
                  aria-label={c}
                  aria-pressed={form.color === c}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white ring-offset-2 transition dark:ring-offset-[#141C36]"
                  style={{ backgroundColor: c, boxShadow: form.color === c ? `0 0 0 2px ${c}` : undefined }}
                >
                  {form.color === c && <Check className="h-4 w-4" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" isLoading={saving}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

type NodeState = 'done' | 'current' | 'open' | 'locked';

interface LessonDraft {
  title: string;
  content: string;
}

/**
 * Popover under a node in edit mode: title, text, files, then Add/Save and Delete.
 * An existing lesson uploads a chosen file at once; a new lesson keeps the files and uploads them after "Add".
 */
const LessonEditor: React.FC<{
  lesson: CourseLesson | null;
  index: number;
  busy: boolean;
  uploading: boolean;
  onSave: (draft: LessonDraft, files: File[]) => void;
  onDelete?: () => void;
  onUpload?: (files: File[]) => void;
  onDeleteFile?: (file: CourseLessonFile) => void;
  onCourseChanged?: (course: LessonCourseDetail) => void;
  /** Offer the AI voice-over (lecture sections only). */
  narration?: boolean;
}> = ({ lesson, index, busy, uploading, onSave, onDelete, onUpload, onDeleteFile, onCourseChanged, narration }) => {
  const { t } = useLanguage();
  const [draft, setDraft] = useState<LessonDraft>({
    title: lesson?.title ?? '',
    content: lesson?.content ?? '',
  });
  const [pending, setPending] = useState<File[]>([]);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.title.trim()) onSave(draft, pending);
      }}
    >
      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">
        {lesson ? t('lessonCourses.lessonN', { n: index + 1 }) : t('lessonCourses.newLesson')}
      </p>
      <input
        value={draft.title}
        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        placeholder={t('lessonCourses.lessonTitle')}
        maxLength={120}
        required
        autoFocus
        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-white"
      />
      <textarea
        value={draft.content}
        onChange={(e) => setDraft({ ...draft, content: e.target.value })}
        placeholder={t('lessonCourses.lessonText')}
        maxLength={20000}
        rows={6}
        className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100"
      />
      {lesson ? (
        <LessonFileList compact files={lesson.files} onDelete={busy || uploading ? undefined : onDeleteFile} />
      ) : (
        pending.length > 0 && (
          <ul className="space-y-1.5">
            {pending.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-[#2C3866] dark:bg-[#0F1530]">
                <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800 dark:text-slate-100" title={f.name}>
                  {f.name}
                </span>
                <span className="text-[11px] text-slate-400">{formatFileSize(f.size)}</span>
                <button
                  type="button"
                  onClick={() => setPending(pending.filter((_, j) => j !== i))}
                  aria-label={t('lessonCourses.removeFile')}
                  className="rounded-md px-1 text-slate-400 hover:text-rose-600"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )
      )}
      <FilePickButton
        uploading={uploading}
        disabled={busy}
        onPick={(files) => (lesson ? onUpload?.(files) : setPending([...pending, ...files]))}
      />
      {lesson && onCourseChanged && narration && <NarrationPanel key={lesson.id} lesson={lesson} onChanged={onCourseChanged} />}
      {lesson && onCourseChanged && <LessonExercisesEditor key={`ex-${lesson.id}`} lesson={lesson} onChanged={onCourseChanged} />}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || uploading}
          className="flex-1 rounded-lg py-2 text-xs font-extrabold uppercase tracking-wide text-white transition active:scale-[0.98] disabled:opacity-60"
          style={{ backgroundColor: '#6C63FF', boxShadow: '0 10px 24px -12px #4F46E5' }}
        >
          {lesson ? t('lessonCourses.saveLesson') : t('lessonCourses.addLesson')}
        </button>
        {onDelete && (
          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            className="flex-1 rounded-lg bg-rose-600 py-2 text-xs font-extrabold uppercase tracking-wide text-white shadow-[0_8px_20px_-10px_#9F1239] transition active:scale-[0.98] disabled:opacity-60"
          >
            {t('lessonCourses.deleteLesson')}
          </button>
        )}
      </div>
    </form>
  );
};

/**
 * The winding path of a course's lessons, with Leo beside it.
 * Edit mode (admins): every node opens an editor, and a "+" node at the end adds a lesson.
 * Student mode: a node shows the lesson and opens it for reading; a locked node says to finish the earlier one.
 */
export const LessonCoursePath: React.FC<{
  course: LessonCourseDetail;
  /** The lessons of the section being shown. */
  lessons: CourseLesson[];
  editable?: boolean;
  busy?: boolean;
  uploading?: boolean;
  onAdd?: (draft: LessonDraft, files: File[]) => Promise<boolean>;
  onSave?: (lesson: CourseLesson, draft: LessonDraft) => Promise<boolean>;
  onDelete?: (lesson: CourseLesson) => Promise<boolean>;
  onUploadFiles?: (lesson: CourseLesson, files: File[]) => void;
  onDeleteFile?: (file: CourseLessonFile) => void;
  onRead?: (lesson: CourseLesson) => void;
  /** Admin: a change made inside a lesson (its narration) that returns the whole course. */
  onCourseChanged?: (course: LessonCourseDetail) => void;
  /** Admin: offer the AI voice-over in the lessons (lecture sections only). */
  narration?: boolean;
}> = ({ course, lessons, editable, busy = false, uploading = false, onAdd, onSave, onDelete, onUploadFiles, onDeleteFile, onRead, onCourseChanged, narration = false }) => {
  const { t } = useLanguage();
  const [openId, setOpenId] = useState<string | null>(null);
  const color = course.color;
  const currentId = editable ? null : (lessons.find((l) => !l.isCompleted && !l.isLocked)?.id ?? null);

  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId]);

  const stateOf = (l: CourseLesson): NodeState =>
    l.isCompleted ? 'done' : l.isLocked ? 'locked' : l.id === currentId ? 'current' : 'open';

  const addIndex = lessons.length;
  const leo = (
    <img src={leoImage} alt="" aria-hidden draggable={false} className="pointer-events-none h-32 w-auto select-none drop-shadow-md" />
  );
  const leoIndex = Math.max(0, lessons.findIndex((l) => l.id === currentId));
  const statusOf = (state: NodeState) => (editable ? null : <PathStatus state={state} color={color}>{t(`path.status.${state}`)}</PathStatus>);

  return (
    <div className="pb-40">
      {lessons.length === 0 && (
        <p className="mx-auto max-w-xs pt-8 text-center text-sm font-bold text-slate-500 dark:text-slate-400">
          {t('lessonCourses.noLessons')} {editable && t('lessonCourses.noLessonsAdmin')}
        </p>
      )}
      <PathRoad>
        {lessons.map((lesson, i) => {
          const state = stateOf(lesson);
          const open = openId === lesson.id;
          const toggle = () => setOpenId(open ? null : lesson.id);
          const meta = [
            state === 'locked' && !editable ? t('lessonCourses.lockedShort') : null,
            lesson.files.length > 0 ? t('lessonCourses.fileCount', { n: lesson.files.length }) : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <PathRow
              key={lesson.id}
              index={i}
              color={color}
              walked={state === 'done'}
              last={!editable && i === lessons.length - 1}
              raised={open}
              aside={i === leoIndex ? leo : undefined}
              node={
                <HexNode state={state} color={color} onClick={toggle} label={`${t('lessonCourses.lessonN', { n: i + 1 })}: ${lesson.title}`} expanded={open}>
                  {lesson.emoji}
                </HexNode>
              }
              card={
                <PathCard
                  state={state}
                  color={color}
                  caption={t('lessonCourses.lessonOf', { n: i + 1, total: lessons.length })}
                  title={lesson.title}
                  meta={meta || undefined}
                  status={statusOf(state)}
                  open={open}
                  onToggle={toggle}
                >
                  {editable ? (
                    <LessonEditor
                      key={lesson.id}
                      lesson={lesson}
                      index={i}
                      busy={busy}
                      uploading={uploading}
                      onSave={async (draft) => {
                        if (onSave && (await onSave(lesson, draft))) setOpenId(null);
                      }}
                      onUpload={(files) => onUploadFiles?.(lesson, files)}
                      onDeleteFile={onDeleteFile}
                      onCourseChanged={onCourseChanged}
                      narration={narration}
                      onDelete={async () => {
                        if (onDelete && (await onDelete(lesson))) setOpenId(null);
                      }}
                    />
                  ) : state === 'locked' ? (
                    <div className="flex items-start gap-2.5" role="status">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" strokeWidth={3} />
                      <p className="text-sm font-bold text-slate-500 dark:text-slate-400">{t('lessonCourses.lockedHint')}</p>
                    </div>
                  ) : (
                    <PathAction
                      color={color}
                      onClick={() => {
                        setOpenId(null);
                        onRead?.(lesson);
                      }}
                    >
                      {t('lessonCourses.read')}
                    </PathAction>
                  )}
                </PathCard>
              }
            />
          );
        })}

        {editable && (
          <PathRow
            index={addIndex}
            color={color}
            walked={false}
            last
            raised={openId === 'new'}
            aside={lessons.length === 0 ? leo : undefined}
            node={
              <HexNode state="add" color={color} onClick={() => setOpenId(openId === 'new' ? null : 'new')} label={t('lessonCourses.addTitle', { n: addIndex + 1 })} expanded={openId === 'new'}>
                <Plus className="h-9 w-9" strokeWidth={3.5} />
              </HexNode>
            }
            card={
              <PathCard
                state="add"
                color={color}
                caption={t('lessonCourses.addCaption')}
                title={t('lessonCourses.addTitle', { n: addIndex + 1 })}
                open={openId === 'new'}
                onToggle={() => setOpenId(openId === 'new' ? null : 'new')}
              >
                <LessonEditor
                  key={`new-${addIndex}`}
                  lesson={null}
                  index={addIndex}
                  busy={busy}
                  uploading={uploading}
                  onSave={async (draft, files) => {
                    if (onAdd && (await onAdd(draft, files))) setOpenId(null);
                  }}
                />
              </PathCard>
            }
          />
        )}
      </PathRoad>
    </div>
  );
};

/** Colored banner on top of a course path: title, description and progress. */
export const CourseBanner: React.FC<{ course: LessonCourseDetail; showProgress?: boolean }> = ({ course, showProgress }) => {
  const { t } = useLanguage();
  const total = course.lessonCount;
  return (
    <div
      className="relative overflow-hidden rounded-3xl px-6 py-5 text-white"
      style={{ backgroundColor: course.color, boxShadow: `0 10px 24px -12px ${shade(course.color)}` }}
    >
      <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-14 right-20 h-32 w-32 rounded-full bg-white/10" />
      <h1 className="relative flex items-center gap-2 text-2xl font-extrabold leading-tight sm:text-3xl">
        {course.hasImage ? (
          <CourseImage courseId={course.id} version={course.imageVersion} alt="" className="h-9 w-9 rounded-xl" />
        ) : (
          <CourseIconGlyph value={course.emoji} className="h-8 w-8" />
        )}
        <span className="truncate">{course.title}</span>
      </h1>
      <p className="relative mt-0.5 text-sm font-bold text-white/90">{course.description || t('lessonCourses.defaultDesc')}</p>
      {showProgress ? (
        <div className="relative mt-4 flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-black/15">
            <div className="h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${total ? (course.completedLessons / total) * 100 : 0}%` }} />
          </div>
          <span className="text-sm font-extrabold">
            {course.completedLessons}/{total}
          </span>
        </div>
      ) : (
        <p className="relative mt-3 text-sm font-extrabold">{t('lessonCourses.lessonCount', { n: total })}</p>
      )}
    </div>
  );
};
