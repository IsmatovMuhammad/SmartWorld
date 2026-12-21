import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { branchApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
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
  const { t } = useLanguage();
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
      toast(t('branches.saved'), 'success');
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
      toast(t('branches.deleted'), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('superadmin.branches.title')}
        description={t('superadmin.branches.subtitle')}
        actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ ...empty })}>{t('branches.new')}</Button>}
      />
      <AsyncView state={state}>
        {(list) => (
          <BranchesTable
            data={list}
            onCreate={() => setForm({ ...empty })}
            actions={(b) => (
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" aria-label={t('common.edit')} title={t('common.edit')}
                  onClick={() => setForm({ id: b.id, name: b.name, code: b.code, address: b.address ?? '', phone: b.phone ?? '', email: b.email ?? '', isActive: b.isActive })}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setDeleting(b)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            )}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? t('branches.edit') : t('branches.new')}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="branch-name" label={t('field.Name')} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input id="branch-code" label={t('field.Code')} required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <Input id="branch-address" label={t('form.addressOptional')} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="branch-phone" label={t('form.phoneOptional')} type="tel" autoComplete="off" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <Input id="branch-email" label={t('form.emailOptional')} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <Checkbox label={t('common.active')} checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={t('branches.deleteTitle')}
        message={t('branches.deleteConfirm', { branch: deleting?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
