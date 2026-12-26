import React, { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { IncludedCourse } from '../../types';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { AsyncView } from '../ui/PageParts';
import { BundlePriceForm } from './BundlePriceForm';
import { IncludeCourseModal } from './IncludeCourseModal';
import { IncludedCourseGrid } from './IncludedCourseGrid';

/** The cards of the outer course and the courses inside it, with a link back to all courses. */
const Cards: React.FC<{
  courseId: string;
  items: IncludedCourse[];
  onRename: (item: IncludedCourse) => void;
  onRemove: (item: IncludedCourse) => void;
  onAdd: () => void;
  onReorder: (items: IncludedCourse[]) => void;
  busy: boolean;
}> = ({ courseId, items, onRename, onRemove, onAdd, onReorder, busy }) => {
  const { t } = useLanguage();
  const state = useApi(() => adminApi.lessonCourse(courseId), [courseId]);
  return (
    <div className="pb-10">
      <Link
        to="/admin/lessons"
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('lessonCourses.back')}
      </Link>
      <AsyncView state={state}>
        {(outer) => (
          <IncludedCourseGrid
            outer={outer}
            items={items}
            linkTo={(id) => `/admin/lessons/${courseId}?open=${id}`}
            onRename={onRename}
            onRemove={onRemove}
            onAdd={onAdd}
            onReorder={onReorder}
            busy={busy}
          >
            <BundlePriceForm key={outer.bundlePrice} outer={outer} items={items} onSaved={state.setData} />
          </IncludedCourseGrid>
        )}
      </AsyncView>
    </div>
  );
};

/** The first course is added with this button; after it the page turns into cards. */
const AddFirst: React.FC<{ onAdd: () => void }> = ({ onAdd }) => {
  const { t } = useLanguage();
  return (
    <section className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{t('courseIncludes.title')}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('courseIncludes.subtitle')}</p>
      </div>
      <Button type="button" variant="outline" leftIcon={<Plus className="h-4 w-4" />} onClick={onAdd}>
        {t('courseIncludes.add')}
      </Button>
    </section>
  );
};

/** Admin and SuperAdmin: the courses inside this course ("SQL" and "C#" inside ".NET"). */
export const IncludedCourses: React.FC<{
  courseId: string;
  items: IncludedCourse[];
  onChanged: (items: IncludedCourse[]) => void;
}> = ({ courseId, items, onChanged }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<IncludedCourse | null>(null);
  const [removing, setRemoving] = useState<IncludedCourse | null>(null);

  const closeAll = () => {
    setAdding(false);
    setRenaming(null);
    setRemoving(null);
  };

  /** Every change returns the new list, so it is drawn at once. After an error the dialog stays open. */
  const run = async (action: () => Promise<IncludedCourse[]>, message: string) => {
    setBusy(true);
    try {
      const updated = await action();
      closeAll();
      onChanged(updated);
      toast(message, 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  /** The cards change places at once; if saving fails they go back. */
  const reorder = (arranged: IncludedCourse[]) => {
    onChanged(arranged);
    setBusy(true);
    adminApi
      .reorderCourseIncludes(courseId, arranged.map((i) => i.id))
      .catch((err: unknown) => {
        onChanged(items);
        toast(extractApiError(err), 'error');
      })
      .finally(() => setBusy(false));
  };

  const save = (childId: string, title: string) =>
    renaming
      ? run(() => adminApi.renameCourseInclude(renaming.id, title), t('courseIncludes.renamed'))
      : run(() => adminApi.addCourseInclude(courseId, childId, title), t('courseIncludes.added'));

  return (
    <>
      {items.length > 0 ? (
        <Cards courseId={courseId} items={items} onRename={setRenaming} onRemove={setRemoving} onAdd={() => setAdding(true)} onReorder={reorder} busy={busy} />
      ) : (
        <AddFirst onAdd={() => setAdding(true)} />
      )}
      <IncludeCourseModal
        open={adding || renaming !== null}
        editing={renaming}
        hiddenIds={[courseId, ...items.map((i) => i.course.id)]}
        saving={busy}
        onSubmit={(childId, title) => void save(childId, title)}
        onClose={closeAll}
      />
      <ConfirmDialog
        open={removing !== null}
        title={t('courseIncludes.remove')}
        message={t('courseIncludes.removeMessage', { name: removing?.title ?? '' })}
        confirmLabel={t('courseIncludes.remove')}
        isLoading={busy}
        onConfirm={() => removing && void run(() => adminApi.removeCourseInclude(removing.id), t('courseIncludes.removed'))}
        onCancel={closeAll}
      />
    </>
  );
};
