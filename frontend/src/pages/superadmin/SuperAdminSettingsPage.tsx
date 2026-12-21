import React, { useEffect, useState } from 'react';
import { CalendarClock, Coins, Loader2, RotateCcw, Search, Settings, SlidersHorizontal, Wallet } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { superAdminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { TranslationKey } from '../../i18n';
import type { StudentCoins, SystemSettingRecord } from '../../types';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

/** How each known setting is explained to a person: a plain title, what it does, and an example for the current value. */
interface Known {
  icon: React.ReactNode;
  accent: string;
  title: TranslationKey;
  desc: TranslationKey;
  unit: TranslationKey;
  min: number;
  max?: number;
  step: number;
  example: (n: number) => { key: TranslationKey; vars?: Record<string, string | number> };
}

const KNOWN: Record<string, Known> = {
  'Billing.GraceDays': {
    icon: <CalendarClock className="h-5 w-5" />,
    accent: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    title: 'settings.grace.title',
    desc: 'settings.grace.desc',
    unit: 'settings.grace.unit',
    min: 0,
    max: 31,
    step: 1,
    example: (n) => (n === 0 ? { key: 'settings.grace.example0' } : { key: 'settings.grace.exampleN', vars: { n, day: n + 1 } }),
  },
  'Coins.SomoniPerCoin': {
    icon: <Coins className="h-5 w-5" />,
    accent: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    title: 'settings.coin.title',
    desc: 'settings.coin.desc',
    unit: 'settings.coin.unit',
    min: 0.01,
    step: 0.01,
    example: (n) => ({ key: 'settings.coin.example', vars: { coins: 50, somoni: +(50 * n).toFixed(2) } }),
  },
};

/** Find a student by first name, last name or email, see their coins in somoni, and set the coins to zero. */
const CoinTool: React.FC = () => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [field, setField] = useState<'firstName' | 'lastName' | 'email'>('firstName');
  const [rows, setRows] = useState<StudentCoins[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState<StudentCoins | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRows(null);
      return;
    }
    let alive = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      superAdminApi
        .studentCoins(q, field)
        .then((r) => alive && setRows(r))
        .catch((err) => alive && toast(extractApiError(err), 'error'))
        .finally(() => alive && setLoading(false));
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query, field, toast]);

  const reset = async () => {
    if (!resetting) return;
    setBusy(true);
    try {
      const updated = await superAdminApi.resetCoins(resetting.studentId);
      setRows((rs) => (rs ?? []).map((r) => (r.studentId === updated.studentId ? updated : r)));
      toast(t('coinTool.done', { name: updated.fullName }), 'success');
      setResetting(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
          <Wallet className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">{t('coinTool.title')}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8A93B5]">{t('coinTool.desc')}</p>
        </div>
      </div>

      <div className="inline-flex gap-1 self-start rounded-xl border border-slate-200 bg-white p-1 dark:border-[#232D52] dark:bg-[#0F1530]" role="tablist">
        {(['firstName', 'lastName', 'email'] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={field === f}
            onClick={() => setField(f)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              field === f
                ? 'bg-indigo-600 text-white dark:bg-[#5B4CF5]'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#8A93B5] dark:hover:bg-[#1A2142] dark:hover:text-white'
            }`}
          >
            {t(`coinTool.by.${f}`)}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          type={field === 'email' ? 'email' : 'text'}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(`coinTool.ph.${field}`)}
          aria-label={t(`coinTool.ph.${field}`)}
          className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden dark:border-[#232D52] dark:bg-[#0F1530] dark:text-white"
        />
        {loading && <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />}
      </div>

      {rows === null ? (
        <p className="text-xs text-slate-500 dark:text-[#8A93B5]">{t('coinTool.hint')}</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-3 py-3 text-center text-sm text-slate-500 dark:bg-[#0F1530] dark:text-[#8A93B5]">{t('coinTool.none')}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.studentId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-[#0F1530]">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{r.fullName}</p>
                <p className="truncate text-xs text-slate-500 dark:text-[#8A93B5]">{r.email}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="flex items-center justify-end gap-1 text-sm font-bold text-amber-600 dark:text-amber-400">
                    <Coins className="h-4 w-4" /> {fmt.number(r.coins)}
                  </p>
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">= {fmt.currency(r.somoni)}</p>
                </div>
                <Button size="sm" variant="danger" leftIcon={<RotateCcw className="h-3.5 w-3.5" />} disabled={r.coins === 0} onClick={() => setResetting(r)}>
                  {t('coinTool.reset')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(resetting)}
        title={t('coinTool.confirmTitle')}
        message={resetting ? t('coinTool.confirmMsg', { name: resetting.fullName, coins: resetting.coins, somoni: fmt.currency(resetting.somoni) }) : ''}
        confirmLabel={t('coinTool.reset')}
        danger
        isLoading={busy}
        onConfirm={() => void reset()}
        onCancel={() => setResetting(null)}
      />
    </Card>
  );
};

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
      const updated = await superAdminApi.updateSetting(editing.id, value.trim().replace(',', '.'));
      state.setData((state.data ?? []).map((x) => (x.id === updated.id ? updated : x)));
      toast(t('settings.saved'), 'success');
      setEditing(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const known = editing ? KNOWN[editing.key] : undefined;
  const previewNumber = Number(value.replace(',', '.'));
  const preview = known && value.trim() !== '' && Number.isFinite(previewNumber) ? known.example(previewNumber) : null;

  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.settings.title')} description={t('settings.pageHint')} />
      <AsyncView state={state}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState icon={<Settings className="h-6 w-6" />} title={t('empty.settings.title')} description={t('empty.settings.desc')} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <CoinTool />
              {list.filter((s) => s.key !== 'Billing.GraceDays').map((s) => {
                const k = KNOWN[s.key];
                const n = Number(s.value);
                const ex = k && Number.isFinite(n) ? k.example(n) : null;
                return (
                  <Card key={s.id} className="flex flex-col gap-4">
                    <div className="flex items-start gap-3">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${k?.accent ?? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300'}`}>
                        {k?.icon ?? <SlidersHorizontal className="h-5 w-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">{k ? t(k.title) : s.key}</h2>
                        <p className="mt-1 text-sm text-slate-500 dark:text-[#8A93B5]">{k ? t(k.desc) : s.description ?? t('common.dash')}</p>
                      </div>
                    </div>

                    <div className="flex items-end justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-[#0F1530]">
                      <div>
                        <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#8A93B5]">{t('settings.current')}</p>
                        <p className="mt-1 text-3xl font-extrabold text-slate-900 dark:text-white">
                          {s.value} {k && <span className="text-sm font-medium text-slate-500 dark:text-[#8A93B5]">{t(k.unit)}</span>}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => open(s)}>{t('common.edit')}</Button>
                    </div>

                    {ex && (
                      <p className="rounded-xl border border-dashed border-slate-200 px-3 py-2 text-sm text-slate-600 dark:border-[#232D52] dark:text-slate-300">
                        💡 {t(ex.key, ex.vars)}
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          )
        }
      </AsyncView>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? (known ? t(known.title) : editing.key) : ''}
        description={editing ? (known ? t(known.desc) : editing.description ?? undefined) : undefined}
      >
        {editing && (
          <form onSubmit={save} className="space-y-4">
            <Input
              id="setting-value"
              label={known ? `${t('settings.newValue')} (${t(known.unit)})` : t('col.value')}
              required
              type={known ? 'number' : 'text'}
              min={known?.min}
              max={known?.max}
              step={known?.step}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            {preview && (
              <p className="rounded-xl bg-indigo-50 px-3 py-2 text-sm text-indigo-700 dark:bg-[#2A2370] dark:text-[#B9B2FF]">💡 {t(preview.key, preview.vars)}</p>
            )}
            <p className="text-xs text-amber-600 dark:text-amber-400">{t('settings.warning')}</p>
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
