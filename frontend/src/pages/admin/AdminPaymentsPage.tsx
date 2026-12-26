import React, { useEffect, useState } from 'react';
import { AlertTriangle, CreditCard, History, Smartphone, Users, Wallet } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { DebtorRecord, PaymentRecord, PaymentTransactionRecord } from '../../types';
import { TopUpsView } from '../../components/records/TopUpsView';
import { PaymentsTable } from '../../components/records/RecordTables';
import { AsyncView, Checkbox, FormSelect, PageHeader } from '../../components/ui/PageParts';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatCard } from '../../components/ui/StatCard';
import { cn } from '../../lib/format';

type Tab = 'debtors' | 'topUps' | 'invoices' | 'history';
const METHODS = ['Cash', 'Card', 'BankTransfer', 'Online'] as const;

interface TabInfo {
  id: Tab;
  label: string;
  icon: React.ReactNode;
  /** How many requests wait for the admin. */
  count?: number;
}

/** Who the admin is taking money from: a whole student (oldest months first) or one invoice. */
interface PayTarget {
  studentName: string;
  debt: number;
  studentId?: string;
  paymentId?: string;
}

export const AdminPaymentsPage: React.FC = () => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<Tab>('topUps');
  const [payTarget, setPayTarget] = useState<PayTarget | null>(null);
  const [version, setVersion] = useState(0);
  const topUps = useApi(() => adminApi.topUps());
  const waiting = topUps.data?.filter((x) => x.status === 'Pending').length ?? 0;
  // Monthly invoices are not made any more: their tabs are only for the old ones.
  const hasInvoices = (useApi(() => adminApi.payments()).data?.length ?? 0) > 0;
  const refresh = () => setVersion((v) => v + 1);

  const invoiceTabs: TabInfo[] = [
    { id: 'debtors', label: t('payments.tab.debtors'), icon: <AlertTriangle className="h-4 w-4" /> },
    { id: 'invoices', label: t('payments.tab.invoices'), icon: <CreditCard className="h-4 w-4" /> },
  ];
  const tabs: TabInfo[] = [
    { id: 'topUps', label: t('topUp.tab'), icon: <Smartphone className="h-4 w-4" />, count: waiting },
    { id: 'history', label: t('payments.tab.history'), icon: <History className="h-4 w-4" /> },
    ...(hasInvoices ? invoiceTabs : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.payments.title')} description={t('admin.payments.subtitle')} />
      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1 dark:border-[#232D52] dark:bg-[#141C36]" role="tablist">
        {tabs.map((x) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors',
              tab === x.id
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/25 dark:bg-[#5B4CF5]'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#8A93B5] dark:hover:bg-[#1A2142] dark:hover:text-white',
            )}
          >
            {x.icon}
            {x.label}
            {x.count ? <span className="rounded-full bg-[#FFC83D] px-2 py-0.5 text-xs font-bold text-slate-900">{x.count}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'debtors' && <DebtorsView key={`d${version}`} onPay={setPayTarget} />}
      {tab === 'topUps' && <TopUpsView state={topUps} />}
      {tab === 'invoices' && <InvoicesView key={`i${version}`} onPay={setPayTarget} />}
      {tab === 'history' && <HistoryView key={`h${version}`} />}

      <PayModal target={payTarget} onClose={() => setPayTarget(null)} onDone={() => { setPayTarget(null); refresh(); }} />
    </div>
  );
};

const DebtorsView: React.FC<{ onPay: (t: PayTarget) => void }> = ({ onPay }) => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => adminApi.debtors());
  const columns: Column<DebtorRecord>[] = [
    {
      key: 'student',
      header: t('col.student'),
      render: (d) => (
        <p className="font-medium">{d.studentName}</p>
      ),
    },
    {
      key: 'contact',
      header: t('col.phone'),
      render: (d) => (
        <div className="text-xs">
          <p>{d.phoneNumber ?? t('common.dash')}</p>
          {d.parentPhoneNumber && <p className="text-slate-500">{t('field.FatherPhone')}: {d.parentPhoneNumber}</p>}
          {d.motherPhoneNumber && <p className="text-slate-500">{t('field.MotherPhone')}: {d.motherPhoneNumber}</p>}
        </div>
      ),
    },
    { key: 'months', header: t('col.unpaidMonths'), render: (d) => fmt.number(d.unpaidMonths) },
    {
      key: 'debt',
      header: t('col.totalDebt'),
      render: (d) => (
        <div>
          <p className="font-semibold text-rose-600">{fmt.currency(d.totalDebt)}</p>
          {d.somoniBalance > 0 && <p className="text-xs text-emerald-600">{t('payments.balance', { amount: fmt.currency(d.somoniBalance) })}</p>}
        </div>
      ),
    },
    { key: 'due', header: t('col.due'), render: (d) => fmt.date(d.oldestDueDate) },
    {
      key: 'overdue',
      header: t('col.overdue'),
      render: (d) =>
        d.daysOverdue > 0 ? <Badge variant="rose">{t('payments.daysOverdue', { n: d.daysOverdue })}</Badge> : <Badge variant="amber">{t('payments.dueToday')}</Badge>,
    },
    {
      key: 'action',
      header: t('col.action'),
      render: (d) => <Button size="sm" onClick={() => onPay({ studentId: d.studentId, studentName: d.studentName, debt: d.totalDebt })}>{t('payments.pay')}</Button>,
    },
  ];

  return (
    <AsyncView state={state}>
      {(list) => (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard title={t('payments.summary.debtors')} value={fmt.number(list.length)} icon={<Users className="h-5 w-5" />} accent="rose" />
            <StatCard title={t('payments.summary.debt')} value={fmt.currency(list.reduce((s, d) => s + d.totalDebt, 0))} icon={<Wallet className="h-5 w-5" />} accent="amber" />
            <StatCard title={t('payments.summary.unpaid')} value={fmt.number(list.reduce((s, d) => s + d.unpaidMonths, 0))} icon={<CreditCard className="h-5 w-5" />} accent="indigo" />
          </div>
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(d) => d.studentId}
            searchPlaceholder={t('admin.payments.search')}
            searchFilter={(d, q) => d.studentName.toLowerCase().includes(q) || (d.phoneNumber ?? '').includes(q)}
            empty={{ icon: <Users className="h-6 w-6" />, title: t('empty.debtors.title'), description: t('empty.debtors.desc') }}
          />
        </div>
      )}
    </AsyncView>
  );
};

const InvoicesView: React.FC<{ onPay: (t: PayTarget) => void }> = ({ onPay }) => {
  const { t } = useLanguage();
  const state = useApi(() => adminApi.payments());
  const [onlyUnpaid, setOnlyUnpaid] = useState(false);
  return (
    <AsyncView state={state}>
      {(list) => (
        <PaymentsTable
          data={onlyUnpaid ? list.filter((p) => p.remainingDebt > 0) : list}
          onPay={(p: PaymentRecord) => onPay({ paymentId: p.id, studentName: p.studentName, debt: p.remainingDebt })}
          toolbarExtra={<Checkbox label={t('payments.onlyUnpaid')} checked={onlyUnpaid} onChange={setOnlyUnpaid} />}
          empty={{ icon: <CreditCard className="h-6 w-6" />, title: t('empty.payments.title'), description: t('empty.payments.desc') }}
        />
      )}
    </AsyncView>
  );
};

const HistoryView: React.FC = () => {
  const { t, tx, fmt } = useLanguage();
  const state = useApi(() => adminApi.paymentTransactions());
  const columns: Column<PaymentTransactionRecord>[] = [
    { key: 'date', header: t('col.date'), render: (x) => fmt.dateTime(x.paidAt) },
    { key: 'student', header: t('col.student'), render: (x) => <span className="font-medium">{x.studentName}</span> },
    { key: 'for', header: t('col.for'), render: (x) => (x.periodLabel ? fmt.date(x.periodLabel) : x.source === 'Balance' ? (x.notes ?? t('common.dash')) : t('balanceHistory.came')) },
    { key: 'amount', header: t('col.amount'), render: (x) => (x.source === 'Balance' ? <span className="font-semibold">{fmt.currency(x.amount)}</span> : <span className="font-semibold text-emerald-600">+{fmt.currency(x.amount)}</span>) },
    {
      key: 'source',
      header: t('col.source'),
      render: (x) => <Badge variant={x.source === 'Admin' ? 'emerald' : x.source === 'Coins' ? 'amber' : 'sky'}>{tx(`enum.paymentSource.${x.source}`)}</Badge>,
    },
    { key: 'method', header: t('col.method'), render: (x) => (x.source === 'Admin' ? tx(`enum.paymentMethod.${x.method}`) : t('common.dash')) },
    { key: 'note', header: t('col.note'), render: (x) => (x.source === 'Balance' ? null : x.notes) ?? t('common.dash') },
  ];
  return (
    <AsyncView state={state}>
      {(list) => (
        <DataTable
          data={list}
          columns={columns}
          keyExtractor={(x) => x.id}
          searchPlaceholder={t('admin.payments.search')}
          searchFilter={(x, q) => x.studentName.toLowerCase().includes(q)}
          empty={{ icon: <History className="h-6 w-6" />, title: t('empty.transactions.title'), description: t('empty.transactions.desc') }}
        />
      )}
    </AsyncView>
  );
};

const PayModal: React.FC<{ target: PayTarget | null; onClose: () => void; onDone: () => void }> = ({ target, onClose, onDone }) => {
  const { t, tx, fmt } = useLanguage();
  const { toast } = useToast();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<string>('Cash');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Reset the form whenever a new target opens.
  useEffect(() => {
    if (target) {
      setAmount(String(target.debt));
      setMethod('Cash');
      setNotes('');
    }
  }, [target]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setSaving(true);
    try {
      const payload = { amount: Number(amount), method, notes: notes.trim() || undefined };
      if (target.studentId) {
        const res = await adminApi.payStudent(target.studentId, payload);
        toast(t('payments.success'), 'success', res.addedToBalance > 0 ? t('payments.toBalance', { amount: fmt.currency(res.addedToBalance) }) : undefined);
      } else if (target.paymentId) {
        await adminApi.payInvoice(target.paymentId, payload);
        toast(t('payments.success'), 'success');
      }
      onDone();
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={Boolean(target)} onClose={onClose} title={target ? t('payments.payTitle', { name: target.studentName }) : ''} description={t('payments.payHint')}>
      {target && (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">{t('payments.currentDebt', { amount: fmt.currency(target.debt) })}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input id="pay-amount" label={t('payments.amount')} type="number" min={0.01} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
            <FormSelect id="pay-method" label={t('payments.method')} value={method} onChange={(e) => setMethod(e.target.value)}>
              {METHODS.map((m) => <option key={m} value={m}>{tx(`enum.paymentMethod.${m}`)}</option>)}
            </FormSelect>
          </div>
          <Input id="pay-notes" label={t('payments.notes')} value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" isLoading={saving}>{t('payments.pay')}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
