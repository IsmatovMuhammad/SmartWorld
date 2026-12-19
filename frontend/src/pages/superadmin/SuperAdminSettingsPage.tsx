import React, { useState } from 'react';
import { Settings } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { superAdminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { SystemSettingRecord } from '../../types';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const SuperAdminSettingsPage: React.FC = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => superAdminApi.settings());
  const [editing, setEditing] = useState<SystemSettingRecord | null>(null);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  const open = (s: SystemSettingRecord) => {
    setEditing(s);
    setValue(s.value);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const updated = await superAdminApi.updateSetting(editing.id, value);
      state.setData((state.data ?? []).map((x) => (x.id === updated.id ? updated : x)));
      toast(t('settings.saved'), 'success');
      setEditing(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<SystemSettingRecord>[] = [
    { key: 'key', header: t('col.key'), render: (s) => <span className="font-mono text-xs">{s.key}</span> },
    { key: 'value', header: t('col.value'), render: (s) => <span className="font-semibold">{s.value}</span> },
    { key: 'cat', header: t('col.category'), render: (s) => s.category },
    { key: 'desc', header: t('col.description'), render: (s) => s.description ?? t('common.dash') },
    { key: 'action', header: t('col.action'), render: (s) => <Button size="sm" variant="outline" onClick={() => open(s)}>{t('common.edit')}</Button> },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.settings.title')} description={t('superadmin.settings.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(s) => s.id}
            empty={{ icon: <Settings className="h-6 w-6" />, title: t('empty.settings.title'), description: t('empty.settings.desc') }}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.key ?? ''} description={editing?.description ?? undefined}>
        {editing && (
          <form onSubmit={save} className="space-y-4">
            <Input id="setting-value" label={t('col.value')} required value={value} onChange={(e) => setValue(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
