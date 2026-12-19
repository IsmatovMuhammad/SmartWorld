import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import type {
  AttendanceRecord,
  ExamRecord,
  ExpenseRecord,
  HomeworkRecord,
  PaymentRecord,
  ScheduleRecord,
} from '../../types';
import { Badge } from '../ui/Badge';
import { DataTable, type Column } from '../ui/DataTable';
import type { EmptyStateProps } from '../ui/EmptyState';

interface TableProps<T> {
  data: T[];
  empty: EmptyStateProps;
}

export const ScheduleTable: React.FC<TableProps<ScheduleRecord>> = ({ data, empty }) => {
  const { t, fmt } = useLanguage();
  const columns: Column<ScheduleRecord>[] = [
    { key: 'group', header: t('col.group'), render: (s) => <span className="font-medium">{s.groupName}</span> },
    { key: 'course', header: t('col.course'), render: (s) => s.courseTitle },
    { key: 'teacher', header: t('col.teacher'), render: (s) => s.teacherName },
    { key: 'day', header: t('col.day'), render: (s) => fmt.dayOfWeek(s.dayOfWeek) },
    { key: 'time', header: t('col.time'), render: (s) => `${s.startTime}–${s.endTime}` },
    { key: 'room', header: t('col.room'), render: (s) => s.room ?? t('common.dash') },
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(s) => s.id} empty={empty} />;
};

export const AttendanceTable: React.FC<TableProps<AttendanceRecord> & { showStudent?: boolean }> = ({ data, empty, showStudent = true }) => {
  const { t, tx, fmt } = useLanguage();
  const columns: Column<AttendanceRecord>[] = [
    { key: 'date', header: t('col.date'), render: (a) => fmt.date(a.lessonDate) },
    { key: 'time', header: t('col.time'), render: (a) => a.timeRange },
    { key: 'group', header: t('col.group'), render: (a) => a.groupName },
    ...(showStudent ? [{ key: 'student', header: t('col.student'), render: (a: AttendanceRecord) => a.studentName }] : []),
    {
      key: 'status',
      header: t('col.status'),
      render: (a) => (
        <Badge variant={a.status === 'Present' ? 'emerald' : a.status === 'Absent' ? 'rose' : 'amber'}>{tx(`enum.attendance.${a.status}`)}</Badge>
      ),
    },
    { key: 'note', header: t('col.note'), render: (a) => a.note ?? t('common.dash') },
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(a) => a.id} empty={empty} />;
};

export const HomeworkTable: React.FC<TableProps<HomeworkRecord> & { studentView?: boolean }> = ({ data, empty, studentView }) => {
  const { t, tx, fmt } = useLanguage();
  const columns: Column<HomeworkRecord>[] = [
    { key: 'title', header: t('col.homework'), render: (h) => <div><p className="font-medium">{h.title}</p><p className="text-xs text-slate-500">{h.description}</p></div> },
    { key: 'group', header: t('col.group'), render: (h) => h.groupName },
    { key: 'due', header: t('col.due'), render: (h) => fmt.date(h.dueDate) },
    studentView
      ? { key: 'status', header: t('col.status'), render: (h) => <Badge variant={h.status === 'Graded' ? 'emerald' : 'amber'}>{tx(`enum.homework.${h.status ?? 'Assigned'}`)}</Badge> }
      : { key: 'subs', header: t('col.submissions'), render: (h) => fmt.number(h.submissionsCount) },
    { key: 'score', header: t('col.score'), render: (h) => `${h.score ?? t('common.dash')} / ${h.maxScore}` },
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(h) => h.id} empty={empty} />;
};

export const ExamsTable: React.FC<TableProps<ExamRecord> & { studentView?: boolean }> = ({ data, empty, studentView }) => {
  const { t, tx, fmt } = useLanguage();
  const columns: Column<ExamRecord>[] = [
    { key: 'title', header: t('col.exam'), render: (e) => <span className="font-medium">{e.title}</span> },
    { key: 'course', header: t('col.course'), render: (e) => e.courseTitle },
    { key: 'group', header: t('col.group'), render: (e) => e.groupName ?? t('common.dash') },
    { key: 'type', header: t('col.type'), render: (e) => tx(`enum.exam.${e.type}`) },
    { key: 'date', header: t('col.scheduled'), render: (e) => fmt.dateTime(e.scheduledAt) },
    ...(studentView
      ? [{
          key: 'result',
          header: t('col.result'),
          render: (e: ExamRecord) =>
            e.percentage != null ? <Badge variant={e.isPassed ? 'emerald' : 'rose'}>{Math.round(e.percentage)}%</Badge> : t('common.dash'),
        }]
      : []),
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(e) => e.id} empty={empty} />;
};

export const PaymentsTable: React.FC<TableProps<PaymentRecord>> = ({ data, empty }) => {
  const { t, tx, fmt } = useLanguage();
  const columns: Column<PaymentRecord>[] = [
    { key: 'receipt', header: t('col.receipt'), render: (p) => <span className="font-mono text-xs">{p.receiptNumber}</span> },
    { key: 'student', header: t('col.student'), render: (p) => p.studentName },
    { key: 'course', header: t('col.course'), render: (p) => p.courseTitle },
    { key: 'paid', header: t('col.paid'), render: (p) => fmt.currency(p.paidAmount) },
    { key: 'debt', header: t('col.debt'), render: (p) => fmt.currency(p.remainingDebt) },
    { key: 'due', header: t('col.due'), render: (p) => fmt.date(p.dueDate) },
    { key: 'method', header: t('col.method'), render: (p) => tx(`enum.paymentMethod.${p.method}`) },
    { key: 'status', header: t('col.status'), render: (p) => <Badge variant={p.status === 'Paid' ? 'emerald' : 'amber'}>{tx(`enum.paymentStatus.${p.status}`)}</Badge> },
  ];
  return (
    <DataTable
      data={data}
      columns={columns}
      keyExtractor={(p) => p.id}
      searchPlaceholder={t('admin.payments.search')}
      searchFilter={(p, q) => p.studentName.toLowerCase().includes(q) || p.receiptNumber.toLowerCase().includes(q)}
      empty={empty}
    />
  );
};

export const ExpensesTable: React.FC<TableProps<ExpenseRecord>> = ({ data, empty }) => {
  const { t, tx, fmt } = useLanguage();
  const columns: Column<ExpenseRecord>[] = [
    { key: 'title', header: t('col.expense'), render: (e) => <span className="font-medium">{e.title}</span> },
    { key: 'cat', header: t('col.category'), render: (e) => tx(`enum.expense.${e.category}`) },
    { key: 'amount', header: t('col.amount'), render: (e) => fmt.currency(e.amount) },
    { key: 'date', header: t('col.date'), render: (e) => fmt.date(e.expenseDate) },
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(e) => e.id} empty={empty} />;
};
