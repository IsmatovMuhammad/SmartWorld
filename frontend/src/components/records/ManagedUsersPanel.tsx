import React, { useState } from 'react';
import { Eye, GraduationCap, Pencil, Plus, Trash2, UserCog, Users } from 'lucide-react';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import type { TranslationKey } from '../../i18n';
import type { CreateUserPayload, ManagedUser, UpdateUserPayload } from '../../types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { DataTable, type Column } from '../ui/DataTable';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { AsyncView, Checkbox } from '../ui/PageParts';

type Entity = 'Admin' | 'Teacher' | 'Student';

const TEXT: Record<Entity, { add: TranslationKey; edit: TranslationKey; del: TranslationKey; search: TranslationKey; saved: TranslationKey; deleted: TranslationKey; confirm: TranslationKey; emptyTitle: TranslationKey; emptyDesc: TranslationKey; col: TranslationKey }> = {
  Admin: { add: 'users.add.Admin', edit: 'users.edit.Admin', del: 'users.delete.Admin', search: 'users.search.Admin', saved: 'users.saved.Admin', deleted: 'users.deleted.Admin', confirm: 'users.confirmDelete', emptyTitle: 'empty.admins.title', emptyDesc: 'empty.admins.desc', col: 'col.admin' },
  Teacher: { add: 'users.add.Teacher', edit: 'users.edit.Teacher', del: 'users.delete.Teacher', search: 'users.search.Teacher', saved: 'users.saved.Teacher', deleted: 'users.deleted.Teacher', confirm: 'users.confirmDelete', emptyTitle: 'empty.teachers.title', emptyDesc: 'empty.teachers.desc', col: 'col.teacher' },
  Student: { add: 'users.add.Student', edit: 'users.edit.Student', del: 'users.delete.Student', search: 'users.search.Student', saved: 'users.saved.Student', deleted: 'users.deleted.Student', confirm: 'users.confirmDelete', emptyTitle: 'empty.students.title', emptyDesc: 'empty.students.desc', col: 'col.student' },
};
const ICON: Record<Entity, React.ReactNode> = {
  Admin: <UserCog className="h-6 w-6" />,
  Teacher: <Users className="h-6 w-6" />,
  Student: <GraduationCap className="h-6 w-6" />,
};

interface Props {
  entity: Entity;
  load: () => Promise<ManagedUser[]>;
  create: (p: CreateUserPayload) => Promise<ManagedUser>;
  update: (id: string, p: UpdateUserPayload) => Promise<ManagedUser>;
  remove: (id: string) => Promise<unknown>;
  withSpecialization?: boolean;
  extraColumns?: Column<ManagedUser>[];
  onView?: (u: ManagedUser) => void;
}

interface FormState {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber: string;
  specialization: string;
  parentName: string;
  parentPhoneNumber: string;
  motherPhoneNumber: string;
  isActive: boolean;
}

const emptyForm: FormState = { firstName: '', lastName: '', email: '', password: '', phoneNumber: '', specialization: '', parentName: '', parentPhoneNumber: '', motherPhoneNumber: '', isActive: true };

export const ManagedUsersPanel: React.FC<Props> = ({ entity, load, create, update, remove, withSpecialization, extraColumns = [], onView }) => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const state = useApi(load);
  const [form, setForm] = useState<FormState | null>(null);
  const [deleting, setDeleting] = useState<ManagedUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [onlyNoGroup, setOnlyNoGroup] = useState(false);
  const txt = TEXT[entity];
  const isStudent = entity === 'Student';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const list = state.data ?? [];
      const common = {
        firstName: form.firstName,
        lastName: form.lastName,
        phoneNumber: form.phoneNumber || undefined,
        specialization: form.specialization || undefined,
        parentName: isStudent ? form.parentName || undefined : undefined,
        parentPhoneNumber: isStudent ? form.parentPhoneNumber || undefined : undefined,
        motherPhoneNumber: isStudent ? form.motherPhoneNumber || undefined : undefined,
      };
      if (form.id) {
        const updated = await update(form.id, { ...common, isActive: form.isActive, newPassword: form.password || undefined });
        state.setData(list.map((u) => (u.id === updated.id ? updated : u)));
      } else {
        const created = await create({ ...common, email: form.email, password: form.password });
        state.setData([created, ...list]);
      }
      toast(t(txt.saved), 'success');
      setForm(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await remove(deleting.id);
      state.setData((state.data ?? []).filter((u) => u.id !== deleting.id));
      toast(t(txt.deleted), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const columns: Column<ManagedUser>[] = [
    { key: 'name', header: t(txt.col), render: (u) => <div><p className="font-semibold">{u.fullName}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
    { key: 'phone', header: t('col.phone'), render: (u) => u.phoneNumber || t('common.dash') },
    ...(withSpecialization ? [{ key: 'spec', header: t('col.specialization'), render: (u: ManagedUser) => u.specialization || t('common.dash') }] : []),
    ...extraColumns,
    { key: 'status', header: t('col.account'), render: (u) => <Badge variant={u.isActive ? 'emerald' : 'rose'}>{u.isActive ? t('common.active') : t('common.inactive')}</Badge> },
    { key: 'created', header: t('col.created'), render: (u) => fmt.date(u.createdAt) },
    {
      key: 'actions',
      header: t('col.actions'),
      render: (u) => (
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          {onView && (
            <Button size="sm" variant="ghost" aria-label={t('common.view')} title={t('common.view')} onClick={() => onView(u)}>
              <Eye className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            aria-label={t('common.edit')}
            title={t('common.edit')}
            onClick={() =>
              setForm({
                id: u.id,
                firstName: u.firstName,
                lastName: u.lastName,
                email: u.email,
                password: '',
                phoneNumber: u.phoneNumber ?? '',
                specialization: u.specialization ?? '',
                parentName: u.parentName ?? '',
                parentPhoneNumber: u.parentPhoneNumber ?? '',
                motherPhoneNumber: u.motherPhoneNumber ?? '',
                isActive: u.isActive,
              })
            }
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setDeleting(u)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ ...emptyForm })}>
          {t(txt.add)}
        </Button>
      </div>
      <AsyncView state={state}>
        {(all) => {
          const canFilter = entity !== 'Admin';
          const noGroup = all.filter((u) => (u.groupsCount ?? 0) === 0).length;
          const list = canFilter && onlyNoGroup ? all.filter((u) => (u.groupsCount ?? 0) === 0) : all;
          const chip = (active: boolean) =>
            `inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              active
                ? 'bg-indigo-600 text-white dark:bg-[#5B4CF5]'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#8A93B5] dark:hover:bg-[#1A2142] dark:hover:text-white'
            }`;
          return (
          <div className="space-y-4">
            {canFilter && (
              <div className="inline-flex gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-[#232D52] dark:bg-[#141C36]" role="tablist">
                <button type="button" role="tab" aria-selected={!onlyNoGroup} className={chip(!onlyNoGroup)} onClick={() => setOnlyNoGroup(false)}>
                  {t('users.filterAll')} <span className="opacity-70">{all.length}</span>
                </button>
                <button type="button" role="tab" aria-selected={onlyNoGroup} className={chip(onlyNoGroup)} onClick={() => setOnlyNoGroup(true)}>
                  {t('users.filterNoGroup')} <span className="opacity-70">{noGroup}</span>
                </button>
              </div>
            )}
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(u) => u.id}
            searchPlaceholder={t(txt.search)}
            searchFilter={(u, q) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)}
            onRowClick={onView}
            empty={
              canFilter && onlyNoGroup && all.length > 0
                ? { icon: ICON[entity], title: t('users.noGroupEmpty'), description: t('users.noGroupEmptyDesc') }
                : { icon: ICON[entity], title: t(txt.emptyTitle), description: t(txt.emptyDesc), actionLabel: t(txt.add), onAction: () => setForm({ ...emptyForm }) }
            }
          />
          </div>
          );
        }}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? t(txt.edit) : t(txt.add)}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t('field.FirstName')} required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              <Input label={t('field.LastName')} required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
            <Input label={t('field.Email')} type="email" autoComplete="off" required disabled={Boolean(form.id)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input
              label={form.id ? t('form.newPasswordOptional') : t('field.Password')}
              type="password"
              required={!form.id}
              autoComplete="new-password"
              hint={t('form.passwordHint')}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <Input label={t('form.phoneOptional')} type="tel" autoComplete="off" placeholder="+992 90 000 0000" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} />
            {withSpecialization && (
              <Input label={t('form.specializationOptional')} value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
            )}
            {isStudent && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label={t('form.fatherPhoneOptional')} type="tel" autoComplete="off" placeholder="+992 90 000 0000" value={form.parentPhoneNumber} onChange={(e) => setForm({ ...form, parentPhoneNumber: e.target.value })} />
                <Input label={t('form.motherPhoneOptional')} type="tel" autoComplete="off" placeholder="+992 90 000 0000" value={form.motherPhoneNumber} onChange={(e) => setForm({ ...form, motherPhoneNumber: e.target.value })} />
              </div>
            )}
            {isStudent && !form.id && <p className="text-xs text-slate-500 dark:text-slate-400">{t('users.studentNoGroupHint')}</p>}
            {form.id && <Checkbox label={t('form.accountActive')} checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={t(txt.del)}
        message={t(txt.confirm, { name: deleting?.fullName ?? '', email: deleting?.email ?? '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
