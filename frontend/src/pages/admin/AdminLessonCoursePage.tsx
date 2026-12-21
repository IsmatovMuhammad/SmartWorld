import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { CourseLesson, CourseLessonFile, CourseSection, LessonCourseDetail } from '../../types';
import { AsyncView } from '../../components/ui/PageParts';
import { CourseBanner, LessonCoursePath } from '../../components/lessons/LessonCourseParts';
import { isLectureSection, SectionHeader, SectionNameModal, SectionTabs } from '../../components/lessons/CourseSections';
import { SectionPracticeFiller } from '../../components/lessons/SectionPracticeFiller';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { LessonAiTerminal } from '../../components/lessons/LessonAiTerminal';

/**
 * Admin and SuperAdmin: a course's sections ("Лекция", "Практика"…), each a lesson path.
 * Tap a node to edit or delete it, "+" to add a lesson; the tabs add, rename and delete sections.
 */
export const AdminLessonCoursePage: React.FC = () => {
  const { courseId = '' } = useParams();
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const state = useApi(() => adminApi.lessonCourse(courseId), [courseId]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sectionId, setSectionId] = useState<string | null>(null);
  /** The section name dialog: adding a new section, or renaming the one with this id. */
  const [naming, setNaming] = useState<{ id?: string; title: string } | null>(null);
  const [deletingSection, setDeletingSection] = useState<CourseSection | null>(null);

  const course = state.data;
  const active = course?.sections.find((s) => s.id === sectionId) ?? course?.sections[0] ?? null;

  const saveSection = async (title: string) => {
    if (!naming) return;
    const before = new Set(course?.sections.map((s) => s.id));
    const ok = await run(
      () => (naming.id ? adminApi.updateCourseSection(naming.id, title) : adminApi.addCourseSection(courseId, title)),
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

  /** Adds a lesson, then uploads the files chosen for it. */
  const addLesson = async (draft: { title: string; content: string }, files: File[]) => {
    if (!active) return false;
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
      return false;
    } finally {
      setBusy(false);
    }
    if (created && files.length) await uploadFiles(created.id, files);
    return true;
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
      <button
        type="button"
        onClick={() => navigate('/admin/lessons')}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('lessonCourses.back')}
      </button>
      <AsyncView state={state}>
        {(course) => (
          <div className="space-y-6">
            <CourseBanner course={course} />
            <SectionTabs
              course={course}
              activeId={active?.id ?? null}
              onSelect={setSectionId}
              onAdd={() => setNaming({ title: '' })}
            />
            {active ? (
              <>
                <SectionHeader
                  section={active}
                  onRename={() => setNaming({ id: active.id, title: active.title })}
                  onDelete={() => setDeletingSection(active)}
                />
                <LessonAiTerminal key={`ai-${active.id}`} course={course} section={active} onChanged={state.setData} />
                {!isLectureSection(active.title) && <SectionPracticeFiller key={`fill-${active.id}`} section={active} onChanged={state.setData} />}
                <LessonCoursePath
                  key={active.id}
                  course={course}
                  lessons={active.lessons}
                  editable
                  narration={isLectureSection(active.title)}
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
        initial={naming?.title ?? ''}
        editing={!!naming?.id}
        saving={busy}
        onSubmit={(title) => void saveSection(title)}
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
