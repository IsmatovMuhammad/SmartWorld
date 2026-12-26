import React, { useEffect, useState } from 'react';
import { Check, Lock, Plus, Save, Trash2, Upload } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { CourseCategory, CourseLesson, CourseLessonFile, LessonCourseDetail, LessonCoursePayload, LessonExercise } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { FormSelect, FormTextarea } from '../ui/PageParts';
import { categoryOf, COURSE_CATEGORIES } from '../../lib/courseCategories';
import { useCategoryName } from './CourseCategoryTabs';
import leoImage from '../../assets/leo.png';
import { HexNode, PathAction, PathCard, PathRoad, PathRow, PathStatus } from '../path/PathParts';
import { FilePickButton, LessonFileList, formatFileSize } from './LessonFiles';
import { NarrationPanel } from './LessonNarration';
import { LessonExamplePanel, type ExampleLanguage } from './LessonExamplePanel';
import { LessonExercisesEditor, type PracticeSettings } from './LessonExercisesEditor';
import { CourseThumb } from './CourseThumb';
import { COURSE_ICON_PRESETS, COURSE_IMAGE_TYPES, CourseIconGlyph, CourseImage, LocalImage, MAX_COURSE_IMAGE_BYTES } from './CourseImage';
import { useToast } from '../../context/ToastContext';

export const LESSON_COURSE_COLORS = ['#6C63FF', '#0EA5E9', '#14B8A6', '#F97316', '#F43F5E', '#8B5CF6', '#EC4899', '#64748B'];

/** The price of a new course in somoni, the same as on the server. */
export const DEFAULT_COURSE_PRICE = 5;
const MAX_COURSE_PRICE = 10_000;

/** A darker shade of a #RRGGBB color, for the 3D "button" shadow under nodes. */
export function shade(hex: string, factor = 0.78): string {
  const n = parseInt(hex.replace('#', ''), 16);
  if (Number.isNaN(n)) return hex;
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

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
  const categoryName = useCategoryName();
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
          <FormSelect label={t('courseCategory.label')} value={form.category} onChange={(e) => onChange({ ...form, category: e.target.value as CourseCategory })}>
            {COURSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {categoryName(c)}
              </option>
            ))}
          </FormSelect>
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            max={MAX_COURSE_PRICE}
            step="0.01"
            required
            label={`${t('lessonCourses.fieldPrice')} (${t('currency.somoni')})`}
            hint={t('lessonCourses.priceHint')}
            value={form.price ?? ''}
            onChange={(e) => onChange({ ...form, price: e.target.value === '' ? undefined : Number(e.target.value) })}
          />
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

/** A lesson that was just created: tasks that could not be saved, and what the AI must write for it. */
interface PracticeStart {
  lessonId: string;
  items?: LessonExercise[];
  settings?: PracticeSettings;
  /** AI practice: write the example in this language. */
  example?: ExampleLanguage;
}

const EDITOR_LABEL = 'block text-[11px] font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400';
const EDITOR_FIELD =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-[#2C3866] dark:bg-[#0B1128] dark:text-slate-100';

/**
 * Popover under a node in edit mode: title, then Add/Save and Delete. A lecture also has its text and files here;
 * other lessons are for practice, so their text (written by the AI terminal) is kept but not edited here.
 * An existing lesson uploads a chosen file at once; a new lesson keeps the files and uploads them after "Add".
 */
const LessonEditor: React.FC<{
  /** The category of the course: it decides which tasks a lesson can have. */
  category: CourseCategory;
  lesson: CourseLesson | null;
  busy: boolean;
  uploading: boolean;
  /** A new lesson also brings its practice tasks, and the settings when the AI must write more. */
  onSave: (draft: LessonDraft, files: File[], tasks: LessonExercise[], settings?: PracticeSettings, example?: ExampleLanguage) => void;
  onDelete?: () => void;
  onUpload?: (files: File[]) => void;
  onDeleteFile?: (file: CourseLessonFile) => void;
  onCourseChanged?: (course: LessonCourseDetail) => void;
  /** A lesson of a lecture section: text, files and the AI voice-over; other lessons have practice instead. */
  lecture?: boolean;
  /** A lesson of the "Практика с AI" section: it has the AI example instead of the practice tasks. */
  aiPractice?: boolean;
  start?: PracticeStart;
  onStarted?: () => void;
}> = ({ category, lesson, busy, uploading, onSave, onDelete, onUpload, onDeleteFile, onCourseChanged, lecture, aiPractice, start, onStarted }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const formRef = React.useRef<HTMLFormElement>(null);
  const [tasks, setTasks] = useState<LessonExercise[]>([]);
  const [draft, setDraft] = useState<LessonDraft>({
    title: lesson?.title ?? '',
    content: lesson?.content ?? '',
  });
  const [pending, setPending] = useState<File[]>([]);

  const submit = (settings?: PracticeSettings, example?: ExampleLanguage) => {
    // The practice buttons are outside the form: show "fill in the title" there too.
    if (!draft.title.trim()) {
      formRef.current?.querySelector('input')?.focus();
      formRef.current?.reportValidity();
      return;
    }
    const empty = tasks.findIndex((x) => !x.prompt.trim() || !x.solution.trim());
    if (empty >= 0) {
      toast(t('exercises.fillAll', { n: empty + 1 }), 'error');
      return;
    }
    onSave(draft, pending, tasks, settings, example);
  };

  return (
    <div className="space-y-3">
      {/* "Save" stores the title and the text; files, voice-over and practice are saved on their own. */}
      <form
        ref={formRef}
        className={lecture ? 'space-y-2.5' : 'flex flex-wrap items-end gap-2'}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className={`block space-y-1 ${lecture ? '' : 'min-w-0 flex-1 basis-64'}`}>
          <span className={EDITOR_LABEL}>{t('lessonCourses.lessonTitle')}</span>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            maxLength={120}
            required
            autoFocus
            className={`${EDITOR_FIELD} h-9 text-sm font-bold`}
          />
        </label>
        {lecture && (
          <label className="block space-y-1">
            <span className={EDITOR_LABEL}>{t('lessonCourses.lessonTextLabel')}</span>
            <textarea
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              placeholder={t('lessonCourses.lessonText')}
              maxLength={20000}
              rows={3}
              // Small while empty; grows with the text, then scrolls.
              className={`${EDITOR_FIELD} field-sizing-content max-h-64 min-h-[76px] resize-y py-2 text-sm font-medium leading-relaxed`}
            />
          </label>
        )}
        {lesson ? (
          lesson.files.length > 0 && (
            <div className={lecture ? '' : 'order-last basis-full'}>
              <LessonFileList compact files={lesson.files} onDelete={busy || uploading ? undefined : onDeleteFile} />
            </div>
          )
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
        <div className={`flex flex-wrap items-center gap-2 ${lecture ? '' : 'max-sm:basis-full'}`}>
          <button
            type="submit"
            disabled={busy || uploading}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[#6C63FF] px-4 text-[13px] font-extrabold text-white shadow-[0_10px_24px_-12px_#4F46E5] transition hover:bg-[#7F78FF] active:scale-[0.98] disabled:opacity-60 max-sm:flex-1"
          >
            {lesson ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" strokeWidth={3} />}
            {lesson ? t('lessonCourses.saveLesson') : t('lessonCourses.addLesson')}
          </button>
          {lecture && (
            <div className="min-w-0 flex-1 max-sm:order-first max-sm:basis-full">
              <FilePickButton
                uploading={uploading}
                disabled={busy}
                onPick={(files) => (lesson ? onUpload?.(files) : setPending([...pending, ...files]))}
              />
            </div>
          )}
          {onDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={onDelete}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-4 w-4" />
              {t('lessonCourses.deleteLesson')}
            </button>
          )}
        </div>
      </form>
      {lesson && onCourseChanged && lecture && <NarrationPanel key={lesson.id} lesson={lesson} onChanged={onCourseChanged} />}
      {aiPractice && (
        <LessonExamplePanel
          key={`example-${lesson?.id ?? 'new'}`}
          lessonId={lesson?.id ?? null}
          title={lesson?.title ?? ''}
          onCreate={(language) => submit(undefined, language)}
          creating={busy}
          autoWrite={start?.example}
          onStarted={onStarted}
        />
      )}
      {/* AI practice has no tasks; those a lesson already has stay visible, because students must solve them. */}
      {lesson && onCourseChanged && !lecture && (!aiPractice || lesson.exercises.length > 0) && (
        <LessonExercisesEditor
          key={`ex-${lesson.id}`}
          category={category}
          lesson={lesson}
          onChanged={onCourseChanged}
          initialItems={start?.items}
          settings={start?.settings}
          autoStart={!!start?.settings}
          onStarted={onStarted}
        />
      )}
      {!lesson && !lecture && !aiPractice && <LessonExercisesEditor category={category} lesson={null} onItems={setTasks} onCreate={submit} creating={busy} />}
    </div>
  );
};

/**
 * The path of a course's lessons: winding, with Leo beside it, for students; a plain list on the left for admins.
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
  /** Creates the lesson with its tasks; null when it failed. tasksSaved is false when only the tasks failed. */
  onAdd?: (draft: LessonDraft, files: File[], tasks: LessonExercise[]) => Promise<{ lessonId: string; tasksSaved: boolean } | null>;
  onSave?: (lesson: CourseLesson, draft: LessonDraft) => Promise<boolean>;
  onDelete?: (lesson: CourseLesson) => Promise<boolean>;
  onUploadFiles?: (lesson: CourseLesson, files: File[]) => void;
  onDeleteFile?: (file: CourseLessonFile) => void;
  onRead?: (lesson: CourseLesson) => void;
  /** Admin: a change made inside a lesson (its narration) that returns the whole course. */
  onCourseChanged?: (course: LessonCourseDetail) => void;
  /** Admin: a lecture section, whose lessons have the AI voice-over and no practice. */
  lecture?: boolean;
  /** Admin: the "Практика с AI" section, whose lessons have the AI example. */
  aiPractice?: boolean;
}> = ({ course, lessons, editable, busy = false, uploading = false, onAdd, onSave, onDelete, onUploadFiles, onDeleteFile, onRead, onCourseChanged, lecture = false, aiPractice = false }) => {
  const { t } = useLanguage();
  const [openId, setOpenId] = useState<string | null>(null);
  const [start, setStart] = useState<PracticeStart | null>(null);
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
    <div className={editable ? 'pb-10' : 'pb-40'}>
      {lessons.length === 0 && (
        <p className={`text-sm font-bold text-slate-500 dark:text-slate-400 ${editable ? 'pt-2' : 'mx-auto max-w-xs pt-8 text-center'}`}>
          {t('lessonCourses.noLessons')} {editable && t('lessonCourses.noLessonsAdmin')}
        </p>
      )}
      <PathRoad list={editable}>
        {lessons.map((lesson, i) => {
          const state = stateOf(lesson);
          const open = openId === lesson.id;
          const toggle = () => setOpenId(open ? null : lesson.id);
          const meta = [
            state === 'locked' && !editable ? t('lessonCourses.lockedShort') : null,
            lesson.files.length > 0 ? t('lessonCourses.fileCount', { n: lesson.files.length }) : null,
            editable && lesson.exercises.length > 0 ? t('practice.count', { n: lesson.exercises.length }) : null,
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
              list={editable}
              aside={!editable && i === leoIndex ? leo : undefined}
              node={
                <HexNode compact={editable} state={state} color={color} onClick={toggle} label={`${t('lessonCourses.lessonN', { n: i + 1 })}: ${lesson.title}`} expanded={open}>
                  {lesson.emoji}
                </HexNode>
              }
              card={
                <PathCard
                  wide={editable}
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
                      category={categoryOf(course)}
                      key={lesson.id}
                      lesson={lesson}
                      busy={busy}
                      uploading={uploading}
                      onSave={async (draft) => {
                        if (onSave && (await onSave(lesson, draft))) setOpenId(null);
                      }}
                      onUpload={(files) => onUploadFiles?.(lesson, files)}
                      onDeleteFile={onDeleteFile}
                      onCourseChanged={onCourseChanged}
                      lecture={lecture}
                      aiPractice={aiPractice}
                      start={start?.lessonId === lesson.id ? start : undefined}
                      onStarted={() => setStart(null)}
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
            list
            node={
              <HexNode compact state="add" color={color} onClick={() => setOpenId(openId === 'new' ? null : 'new')} label={t('lessonCourses.addTitle', { n: addIndex + 1 })} expanded={openId === 'new'}>
                <Plus className="h-7 w-7" strokeWidth={3.5} />
              </HexNode>
            }
            card={
              <PathCard
                wide
                state="add"
                color={color}
                caption={t('lessonCourses.addCaption')}
                title={t('lessonCourses.addTitle', { n: addIndex + 1 })}
                open={openId === 'new'}
                onToggle={() => setOpenId(openId === 'new' ? null : 'new')}
              >
                <LessonEditor
                  category={categoryOf(course)}
                  key={`new-${addIndex}`}
                  lesson={null}
                  lecture={lecture}
                  aiPractice={aiPractice}
                  busy={busy}
                  uploading={uploading}
                  onSave={async (draft, files, tasks, settings, example) => {
                    const added = await onAdd?.(draft, files, tasks);
                    if (!added) return;
                    // Work left to do goes on in the new lesson's own card.
                    const unsaved = added.tasksSaved ? undefined : tasks;
                    if (settings || unsaved || example) {
                      setStart({ lessonId: added.lessonId, items: unsaved, settings, example });
                      setOpenId(added.lessonId);
                    } else {
                      // In the AI practice the next step is the example, so the new lesson opens at once.
                      setOpenId(aiPractice ? added.lessonId : null);
                    }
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

/** Colored banner on top of a course path: picture, title, description and progress. */
export const CourseBanner: React.FC<{ course: LessonCourseDetail; showProgress?: boolean }> = ({ course, showProgress }) => {
  const { t } = useLanguage();
  const total = course.lessonCount;
  const percent = total ? (course.completedLessons / total) * 100 : 0;
  return (
    <div
      className="relative overflow-hidden rounded-[2rem] p-6 text-white sm:p-8"
      style={{ backgroundColor: course.color, boxShadow: `0 10px 24px -12px ${shade(course.color)}` }}
    >
      <div className="pointer-events-none absolute -top-16 -right-10 h-56 w-56 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-black/10" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
        <CourseThumb course={course} className="h-20 w-20 rounded-3xl p-2 text-4xl shadow-lg sm:h-28 sm:w-28 sm:text-6xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl leading-tight font-extrabold break-words sm:text-4xl">{course.title}</h1>
          <p className="mt-2 text-base text-white/90">{course.description || t('lessonCourses.defaultDesc')}</p>
          {showProgress ? (
            <div className="mt-5 flex items-center gap-4">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-black/20">
                <div className="h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${percent}%` }} />
              </div>
              <span className="text-sm font-bold">
                {course.completedLessons}/{total}
              </span>
            </div>
          ) : (
            <p className="mt-4 text-sm font-bold">{t('lessonCourses.lessonCount', { n: total })}</p>
          )}
        </div>
      </div>
    </div>
  );
};
