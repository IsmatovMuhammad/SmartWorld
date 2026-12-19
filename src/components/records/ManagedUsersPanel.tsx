import React, { useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { extractApiError } from '../../lib/axios';
import { formatDate } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../context/ToastContext';
import type { CreateUserPayload, ManagedUser, UpdateUserPayload } from '../../types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { DataTable, type Column } from '../ui/DataTable';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { AsyncView, Checkbox } from '../ui/PageParts';

interface Props {
  entity: string; // "Admin", "Teacher", "Student"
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
  isActive: boolean;
}

const emptyForm: FormState = { firstName: '', lastName: '', email: '', password: '', phoneNumber: '', specialization: '', isActive: true };

export const ManagedUsersPanel: React.FC<Props> = ({ entity, load, create, update, remove, withSpecialization, extraColumns = [], onView }) => {
  const { toast } = useToast();
  const state = useApi(load);
  const [form, setForm] = useState<FormState | null>(null);
  const [deleting, setDeleting] = useState<ManagedUser | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const list = state.data ?? [];
      if (form.id) {
        const updated = await update(form.id, {
          firstName: form.firstName,
          lastName: form.lastName,
          phoneNumber: form.phoneNumber || undefined,
          specialization: form.specialization || undefined,
          isActive: form.isActive,
          newPassword: form.password || undefined,
        });
        state.setData(list.map((u) => (u.id === updated.id ? updated : u)));
      } else {
        const created = await create({
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          password: form.password,
          phoneNumber: form.phoneNumber || undefined,
          specialization: form.specialization || undefined,
        });
        state.setData([created, ...list]);
      }
      toast(`${entity} saved`, 'success');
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
      toast(`${entity} deleted`, 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const columns: Column<ManagedUser>[] = [
    { key: 'name', header: entity, render: (u) => <div><p className="font-semibold">{u.fullName}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
    { key: 'phone', header: 'Phone', render: (u) => u.phoneNumber || '—' },
    ...(withSpecialization ? [{ key: 'spec', header: 'Specialization', render: (u: ManagedUser) => u.specialization || '—' }] : []),
    ...extraColumns,
    { key: 'status', header: 'Account', render: (u) => <Badge variant={u.isActive ? 'emerald' : 'rose'}>{u.isActive ? 'Active' : 'Inactive'}</Badge> },
    { key: 'created', header: 'Created', render: (u) => formatDate(u.createdAt) },
    {
      key: 'actions',
      header: 'Actions',
      render: (u) => (
        <div className="flex gap-1">
          {onView && <Button size="sm" variant="ghost" onClick={() => onView(u)}><Eye className="h-3.5 w-3.5" /></Button>}
          <Button size="sm" variant="ghost" onClick={() => setForm({ id: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email, password: '', phoneNumber: u.phoneNumber ?? '', specialization: u.specialization ?? '', isActive: u.isActive })}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting(u)}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ ...emptyForm })}>Add {entity}</Button>
      </div>
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(u) => u.id}
            searchPlaceholder={`Search ${entity.toLowerCase()}s...`}
            searchFilter={(u, q) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)}
            emptyTitle="No data yet"
            emptyDescription={`No ${entity.toLowerCase()}s have been created.`}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? `Edit ${entity}` : `Add ${entity}`}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="First name" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              <Input label="Last name" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
            <Input label="Email" type="email" required disabled={Boolean(form.id)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input
              label={form.id ? 'New password (optional)' : 'Password'}
              type="password"
              required={!form.id}
              autoComplete="new-password"
              hint="At least 8 characters with upper-case, lower-case letters and a digit."
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <Input label="Phone (optional)" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} />
            {withSpecialization && (
              <Input label="Specialization (optional)" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
            )}
            {form.id && <Checkbox label="Account active" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" isLoading={saving}>Save</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${entity}`}
        message={`Delete ${deleting?.fullName ?? ''} (${deleting?.email ?? ''})? This cannot be undone.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
