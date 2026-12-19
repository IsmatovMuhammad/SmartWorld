import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { branchApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { extractApiError } from '../../lib/axios';
import { useToast } from '../../context/ToastContext';
import type { Branch, BranchPayload } from '../../types';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, Checkbox, PageHeader } from '../../components/ui/PageParts';
import { BranchesTable } from '../../components/records/BranchesTable';

type Form = BranchPayload & { id?: string };
const empty: Form = { name: '', code: '', address: '', phone: '', email: '', isActive: true };

export const SuperAdminBranchesPage: React.FC = () => {
  const { toast } = useToast();
  const state = useApi(() => branchApi.list());
  const [form, setForm] = useState<Form | null>(null);
  const [deleting, setDeleting] = useState<Branch | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const { id, ...payload } = form;
      const list = state.data ?? [];
      if (id) {
        const b = await branchApi.update(id, payload);
        state.setData(list.map((x) => (x.id === b.id ? b : x)));
      } else {
        state.setData([...list, await branchApi.create(payload)]);
      }
      toast('Branch saved', 'success');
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
      await branchApi.remove(deleting.id);
      state.setData((state.data ?? []).filter((b) => b.id !== deleting.id));
      toast('Branch deleted', 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Branch Management"
        description="Create and manage branches."
        actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ ...empty })}>New branch</Button>}
      />
      <AsyncView state={state}>
        {(list) => (
          <BranchesTable
            data={list}
            actions={(b) => (
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setForm({ id: b.id, name: b.name, code: b.code, address: b.address ?? '', phone: b.phone ?? '', email: b.email ?? '', isActive: b.isActive })}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleting(b)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            )}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Edit branch' : 'New branch'}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input label="Code" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <Input label="Address (optional)" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Phone (optional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <Input label="Email (optional)" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <Checkbox label="Active" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" isLoading={saving}>Save</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete branch"
        message={`Delete branch "${deleting?.name ?? ''}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
