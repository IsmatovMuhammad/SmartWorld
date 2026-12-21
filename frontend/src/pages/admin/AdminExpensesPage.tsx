import React, { useState } from 'react';
import { Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi, branchApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { localDate } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { ExpenseRecord, ExpensePayload } from '../../types';
import { ExpensesTable } from '../../components/records/RecordTables';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, FormSelect, FormTextarea, PageHeader } from '../../components/ui/PageParts';

const CATEGORIES = ['Rent', 'Salary', 'Electricity', 'Internet', 'Equipment', 'Marketing', 'Maintenance', 'Other'] as const;

type Form = Omit<ExpensePayload, 'amount' | 'expenseDate'> & { id?: string; amount: string; date: string };

/** Admin: record what the centre spends money on. */
export const AdminExpensesPage: React.FC = () => {
  const { t, tx, fmt } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => adminApi.expenses());
  const branches = useApi(() => branchApi.list());
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<ExpenseRecord | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const { id, amount, date, ...rest } = form;
      const payload: ExpensePayload = { ...rest, amount: Number(amount), expenseDate: `${date}T12:00:00Z`, branchId: rest.branchId || null };
      const list = state.data ?? [];
      if (id) {
        const x = await adminApi.updateExpense(id, payload);
        state.setData(list.map((y) => (y.id === x.id ? x : y)));
      } else {
        state.setData([await adminApi.createExpense(payload), ...list]);
      }
      toast(t('expenses.saved'), 'success');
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
      await adminApi.deleteExpense(deleting.id);
      state.setData((state.data ?? []).filter((x) => x.id !== deleting.id));
      toast(t('expenses.deleted'), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const total = (state.data ?? []).reduce((sum, x) => sum + x.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.expenses.title')}
        description={t('admin.expenses.subtitleManage')}
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setForm({ title: '', category: 'Other', amount: '', date: localDate(), description: '', branchId: '' })}>
            {t('expenses.new')}
          </Button>
        }
      />
      <AsyncView state={state}>
        {(list) => (
          <ExpensesTable
            data={list}
            toolbarExtra={list.length > 0 ? <span className="text-sm text-slate-500">{t('expenses.total', { sum: fmt.currency(total) })}</span> : undefined}
            empty={{ icon: <Receipt className="h-6 w-6" />, title: t('empty.expenses.title'), description: t('empty.expenses.desc') }}
            actions={(x) => (
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" aria-label={t('common.edit')} title={t('common.edit')}
                  onClick={() => setForm({
                    id: x.id, title: x.title, category: x.category, amount: String(x.amount), date: x.expenseDate.slice(0, 10),
                    description: x.description ?? '', branchId: x.branchId ?? '',
                  })}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setDeleting(x)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? t('expenses.edit') : t('expenses.new')}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <Input id="exp-title" label={t('field.Title')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormSelect id="exp-cat" label={t('col.category')} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{tx(`enum.expense.${c}`)}</option>
                ))}
              </FormSelect>
              <FormSelect id="exp-branch" label={t('col.branch')} value={form.branchId ?? ''} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                <option value="">{t('expenses.noBranch')}</option>
                {(branches.data ?? []).map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </FormSelect>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="exp-amount" label={t('col.amount')} type="number" min={0.01} step="0.01" required value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <Input id="exp-date" label={t('col.date')} type="date" max={localDate()} required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <FormTextarea id="exp-desc" label={t('field.Description')} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={t('expenses.deleteTitle')}
        message={t('expenses.deleteConfirm', { title: deleting?.title ?? '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
