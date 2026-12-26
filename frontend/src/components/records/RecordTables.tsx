import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import type {
  ExpenseRecord,
  PaymentRecord,
} from '../../types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DataTable, type Column } from '../ui/DataTable';
import type { EmptyStateProps } from '../ui/EmptyState';

interface TableProps<T> {
  data: T[];
  empty: EmptyStateProps;
  /** Optional last column with buttons for one row. */
  actions?: (row: T) => React.ReactNode;
  toolbarExtra?: React.ReactNode;
}

function withActions<T>(columns: Column<T>[], header: string, actions?: (row: T) => React.ReactNode): Column<T>[] {
  return actions ? [...columns, { key: 'actions', header, render: actions }] : columns;
}

export const paymentStatusVariant = (status: string, daysOverdue = 0): 'emerald' | 'amber' | 'rose' =>
  status === 'Paid' ? 'emerald' : status === 'Overdue' || daysOverdue > 0 ? 'rose' : 'amber';

export const PaymentsTable: React.FC<
  TableProps<PaymentRecord> & { onPay?: (p: PaymentRecord) => void; showStudent?: boolean; toolbarExtra?: React.ReactNode }
> = ({ data, empty, onPay, showStudent = true, toolbarExtra }) => {
  const { t, tx, fmt } = useLanguage();
  const columns: Column<PaymentRecord>[] = [
    ...(showStudent
      ? [{ key: 'student', header: t('col.student'), render: (p: PaymentRecord) => <span className="font-medium">{p.studentName}</span> }]
      : []),
    {
      key: 'period',
      header: t('col.period'),
      render: (p) =>
        p.periodStart ? (
          <span className="whitespace-nowrap">{fmt.date(p.periodStart)} – {p.periodEnd ? fmt.date(p.periodEnd) : ''}</span>
        ) : (
          t('common.dash')
        ),
    },
    { key: 'billed', header: t('col.billed'), render: (p) => fmt.currency(p.totalCoursePrice) },
    { key: 'paid', header: t('col.paid'), render: (p) => fmt.currency(p.paidAmount) },
    {
      key: 'debt',
      header: t('col.debt'),
      render: (p) => <span className={p.remainingDebt > 0 ? 'font-semibold text-rose-600' : ''}>{fmt.currency(p.remainingDebt)}</span>,
    },
    { key: 'due', header: t('col.due'), render: (p) => fmt.date(p.dueDate) },
    {
      key: 'status',
      header: t('col.status'),
      render: (p) => (
        <div className="space-y-1">
          <Badge variant={paymentStatusVariant(p.status, p.daysOverdue)}>{tx(`enum.paymentStatus.${p.status}`)}</Badge>
          {p.remainingDebt > 0 && p.daysOverdue > 0 && <p className="text-xs text-rose-600">{t('payments.daysOverdue', { n: p.daysOverdue })}</p>}
        </div>
      ),
    },
    ...(onPay
      ? [{
          key: 'action',
          header: t('col.action'),
          render: (p: PaymentRecord) =>
            p.remainingDebt > 0 ? <Button size="sm" onClick={() => onPay(p)}>{t('payments.pay')}</Button> : null,
        }]
      : []),
  ];
  return (
    <DataTable
      data={data}
      columns={columns}
      keyExtractor={(p) => p.id}
      searchPlaceholder={showStudent ? t('admin.payments.search') : undefined}
      searchFilter={showStudent ? (p, q) => p.studentName.toLowerCase().includes(q) || p.receiptNumber.toLowerCase().includes(q) : undefined}
      toolbarExtra={toolbarExtra}
      empty={empty}
    />
  );
};

export const ExpensesTable: React.FC<TableProps<ExpenseRecord>> = ({ data, empty, actions, toolbarExtra }) => {
  const { t, tx, fmt } = useLanguage();
  const columns: Column<ExpenseRecord>[] = [
    { key: 'title', header: t('col.expense'), render: (e) => <span className="font-medium">{e.title}</span> },
    { key: 'cat', header: t('col.category'), render: (e) => tx(`enum.expense.${e.category}`) },
    { key: 'amount', header: t('col.amount'), render: (e) => fmt.currency(e.amount) },
    { key: 'date', header: t('col.date'), render: (e) => fmt.date(e.expenseDate) },
    { key: 'branch', header: t('col.branch'), render: (e) => e.branchName ?? t('common.dash') },
  ];
  return <DataTable data={data} columns={withActions(columns, t('col.actions'), actions)} keyExtractor={(e) => e.id} empty={empty} toolbarExtra={toolbarExtra} />;
};
