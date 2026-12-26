import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { categoryOf } from '../../lib/courseCategories';
import { useApi } from '../../lib/useApi';
import type { CourseLesson, CourseLessonFile, CourseSection, LessonCourseDetail, LessonExercise } from '../../types';
import { AsyncView } from '../ui/PageParts';
import { CourseBanner, LessonCoursePath } from './LessonCourseParts';
import { isAiPracticeSection, isLectureSection, SectionHeader, SectionNameModal, SectionTabs } from './CourseSections';
import { PublishBar } from './PublishBar';
import { usePublishCourse } from './usePublishCourse';
import { SectionPracticeFiller } from './SectionPracticeFiller';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { LessonMaker } from './LessonMaker';

interface CourseEditorProps {
  courseId: string;
  /** The name to show when the course is opened inside another one ("SQL for .NET"). */
  title?: string;
  /** Where the link above the course leads, and its text. */
  backTo: string;
  backLabel: string;
  /** Shown under the banner, e.g. the button that adds a course inside. */
  children?: React.ReactNode;
}

/**
 * Admin and SuperAdmin: a course's sections ("Лекция", "Практика"…), each a lesson path.
 * Tap a node to edit or delete it, "+" to add a lesson; the tabs add, rename and delete sections.
 */
export const CourseEditor: React.FC<CourseEditorProps> = ({ courseId, title, backTo, backLabel, children }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => adminApi.lessonCourse(courseId), [courseId]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  /** The AI is writing tasks for new lessons, so the offer to write the missing ones waits. */
  const [making, setMaking] = useState(false);
  const [sectionId, setSectionId] = useState<string | null>(null);
  /** The section name dialog: adding a new section, or renaming the one with this id. */
  const [naming, setNaming] = useState<{ id?: string; title: string; isAiPractice: boolean } | null>(null);
  const [deletingSection, setDeletingSection] = useState<CourseSection | null>(null);

  const course = state.data;
  const publishing = usePublishCourse((_, isPublished) => course && state.setData({ ...course, isPublished }));
  const active = course?.sections.find((s) => s.id === sectionId) ?? course?.sections[0] ?? null;

  const saveSection = async (title: string, isAiPractice: boolean) => {
    if (!naming) return;
    const before = new Set(course?.sections.map((s) => s.id));
    const ok = await run(
      () => (naming.id ? adminApi.updateCourseSection(naming.id, title, isAiPractice) : adminApi.addCourseSection(courseId, title, isAiPractice)),
      t('lessonCourses.sectionSaved'),
      (updated) => {
        // Open a section right after adding it.
        if (!naming.id) setSectionId(updated.sections.find((s) => !before.has(s.id))?.id ?? null);
      },
    );
    if (ok) setNaming(null);
  };

  const deleteSection = async () => {
    if (!deletingSection) return;
    const ok = await run(() => adminApi.deleteCourseSection(deletingSection.id), t('lessonCourses.sectionDeleted'));
    if (ok) {
      setDeletingSection(null);
      setSectionId(null);
    }
  };

  /** Uploads files one by one to a lesson, redrawing the course after each; true when all went up. */
  const uploadFiles = async (lessonId: string, files: File[]) => {
    setUploading(true);
    let ok = true;
    for (const file of files) {
      try {
        state.setData(await adminApi.uploadLessonFile(lessonId, file));
      } catch (err) {
        ok = false;
        toast(`${file.name}: ${extractApiError(err)}`, 'error');
      }
    }
    setUploading(false);
    if (ok && files.length) toast(t('lessonCourses.filesUploaded', { n: files.length }), 'success');
    return ok;
  };

  /** Adds a lesson, then saves its practice tasks and uploads the files chosen for it. */
  const addLesson = async (draft: { title: string; content: string }, files: File[], tasks: LessonExercise[]) => {
    if (!active) return null;
    setBusy(true);
    let created: CourseLesson | undefined;
    try {
      const updated = await adminApi.addCourseLesson(active.id, draft);
      state.setData(updated);
      const lessons = updated.sections.find((s) => s.id === active.id)?.lessons ?? [];
      created = lessons[lessons.length - 1];
      toast(t('lessonCourses.lessonSaved'), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
      return null;
    } finally {
      setBusy(false);
    }
    if (!created) return null;
    let tasksSaved = true;
    if (tasks.length) {
      try {
        state.setData(await adminApi.setLessonExercises(created.id, tasks));
      } catch (err) {
        tasksSaved = false;
        toast(extractApiError(err), 'error');
      }
    }
    if (files.length) await uploadFiles(created.id, files);
    return { lessonId: created.id, tasksSaved };
  };

  const deleteFile = (file: CourseLessonFile) =>
    void run(() => adminApi.deleteLessonFile(file.id), t('lessonCourses.fileDeleted'));

  /** Runs a change that returns the updated course; true when it worked. */
  const run = async (action: () => Promise<LessonCourseDetail>, message: string, after?: (c: LessonCourseDetail) => void) => {
    setBusy(true);
    try {
      const updated = await action();
      state.setData(updated);
      after?.(updated);
      toast(message, 'success');
      return true;
    } catch (err) {
      toast(extractApiError(err), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl" style={{ fontFamily: "'Nunito', sans-serif" }}>
      <Link
        to={backTo}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {backLabel}
      </Link>
      <AsyncView state={state}>
        {(course) => (
          <div className="space-y-6">
            <CourseBanner course={title ? { ...course, title } : course} />
            <PublishBar course={course} saving={publishing.savingId !== null} onToggle={() => void publishing.toggle(course)} />
            {children}
            <SectionTabs
              course={course}
              activeId={active?.id ?? null}
              onSelect={setSectionId}
              onAdd={() => setNaming({ title: '', isAiPractice: false })}
            />
            {active ? (
              <>
                <SectionHeader
                  section={active}
                  onRename={() => setNaming({ id: active.id, title: active.title, isAiPractice: active.isAiPractice })}
                  onDelete={() => setDeletingSection(active)}
                />
                <LessonMaker key={`ai-${active.id}`} course={course} section={active} onChanged={state.setData} onSaving={setMaking} />
                {!making && !isLectureSection(active.title) && !isAiPracticeSection(active) && <SectionPracticeFiller key={`fill-${active.id}`} category={categoryOf(course)} section={active} onChanged={state.setData} />}
                <LessonCoursePath
                  key={active.id}
                  course={course}
                  lessons={active.lessons}
                  editable
                  lecture={isLectureSection(active.title)}
                  aiPractice={isAiPracticeSection(active)}
                  busy={busy}
                  uploading={uploading}
                  onAdd={addLesson}
                  onUploadFiles={(l, files) => void uploadFiles(l.id, files)}
                  onDeleteFile={deleteFile}
                  onCourseChanged={state.setData}
                  onSave={(l, d) => run(() => adminApi.updateCourseLesson(l.id, { ...d, emoji: l.emoji }), t('lessonCourses.lessonSaved'))}
                  onDelete={(l) => run(() => adminApi.deleteCourseLesson(l.id), t('lessonCourses.lessonDeleted'))}
                />
              </>
            ) : (
              <p className="py-10 text-center text-sm font-bold text-slate-500 dark:text-slate-400">{t('lessonCourses.noSections')}</p>
            )}
          </div>
        )}
      </AsyncView>

      <SectionNameModal
        open={naming !== null}
        category={course ? categoryOf(course) : 'programming'}
        initial={naming?.title ?? ''}
        initialIsAiPractice={naming?.isAiPractice ?? false}
        editing={!!naming?.id}
        saving={busy}
        onSubmit={(title, isAiPractice) => void saveSection(title, isAiPractice)}
        onClose={() => setNaming(null)}
      />
      <ConfirmDialog
        open={deletingSection !== null}
        title={t('lessonCourses.deleteSection')}
        message={t('lessonCourses.deleteSectionMessage', { name: deletingSection?.title ?? '', n: deletingSection?.lessons.length ?? 0 })}
        confirmLabel={t('common.delete')}
        isLoading={busy}
        onConfirm={() => void deleteSection()}
        onCancel={() => setDeletingSection(null)}
      />
    </div>
  );
};
