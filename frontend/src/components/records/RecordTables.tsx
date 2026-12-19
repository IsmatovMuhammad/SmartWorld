import React from 'react';
import { formatCurrency, formatDate } from '../../lib/format';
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

const EMPTY = 'No data yet';

export const ScheduleTable: React.FC<{ data: ScheduleRecord[] }> = ({ data }) => {
  const columns: Column<ScheduleRecord>[] = [
    { key: 'group', header: 'Group', render: (s) => <span className="font-medium">{s.groupName}</span> },
    { key: 'course', header: 'Course', render: (s) => s.courseTitle },
    { key: 'teacher', header: 'Teacher', render: (s) => s.teacherName },
    { key: 'day', header: 'Day', render: (s) => s.dayOfWeek },
    { key: 'time', header: 'Time', render: (s) => `${s.startTime}–${s.endTime}` },
    { key: 'room', header: 'Room', render: (s) => s.room ?? '—' },
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(s) => s.id} emptyTitle={EMPTY} emptyDescription="No schedules have been created." />;
};

export const AttendanceTable: React.FC<{ data: AttendanceRecord[]; showStudent?: boolean }> = ({ data, showStudent = true }) => {
  const columns: Column<AttendanceRecord>[] = [
    { key: 'date', header: 'Date', render: (a) => a.lessonDate },
    { key: 'time', header: 'Time', render: (a) => a.timeRange },
    { key: 'group', header: 'Group', render: (a) => a.groupName },
    ...(showStudent ? [{ key: 'student', header: 'Student', render: (a: AttendanceRecord) => a.studentName }] : []),
    {
      key: 'status',
      header: 'Status',
      render: (a) => <Badge variant={a.status === 'Present' ? 'emerald' : a.status === 'Absent' ? 'rose' : 'amber'}>{a.status}</Badge>,
    },
    { key: 'note', header: 'Note', render: (a) => a.note ?? '—' },
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(a) => a.id} emptyTitle={EMPTY} emptyDescription="No attendance records yet." />;
};

export const HomeworkTable: React.FC<{ data: HomeworkRecord[]; studentView?: boolean }> = ({ data, studentView }) => {
  const columns: Column<HomeworkRecord>[] = [
    { key: 'title', header: 'Homework', render: (h) => <div><p className="font-medium">{h.title}</p><p className="text-xs text-slate-500">{h.description}</p></div> },
    { key: 'group', header: 'Group', render: (h) => h.groupName },
    { key: 'due', header: 'Due', render: (h) => formatDate(h.dueDate) },
    studentView
      ? { key: 'status', header: 'Status', render: (h) => <Badge variant={h.status === 'Graded' ? 'emerald' : 'amber'}>{h.status}</Badge> }
      : { key: 'subs', header: 'Submissions', render: (h) => h.submissionsCount },
    { key: 'score', header: 'Score', render: (h) => (h.score != null ? `${h.score} / ${h.maxScore}` : `— / ${h.maxScore}`) },
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(h) => h.id} emptyTitle={EMPTY} emptyDescription="No homework has been assigned." />;
};

export const ExamsTable: React.FC<{ data: ExamRecord[]; studentView?: boolean }> = ({ data, studentView }) => {
  const columns: Column<ExamRecord>[] = [
    { key: 'title', header: 'Exam', render: (e) => <span className="font-medium">{e.title}</span> },
    { key: 'course', header: 'Course', render: (e) => e.courseTitle },
    { key: 'group', header: 'Group', render: (e) => e.groupName ?? '—' },
    { key: 'type', header: 'Type', render: (e) => e.type },
    { key: 'date', header: 'Scheduled', render: (e) => formatDate(e.scheduledAt) },
    ...(studentView
      ? [{
          key: 'result',
          header: 'Result',
          render: (e: ExamRecord) =>
            e.percentage != null ? <Badge variant={e.isPassed ? 'emerald' : 'rose'}>{Math.round(e.percentage)}%</Badge> : '—',
        }]
      : []),
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(e) => e.id} emptyTitle={EMPTY} emptyDescription="No exams have been scheduled." />;
};

export const PaymentsTable: React.FC<{ data: PaymentRecord[] }> = ({ data }) => {
  const columns: Column<PaymentRecord>[] = [
    { key: 'receipt', header: 'Receipt', render: (p) => <span className="font-mono text-xs">{p.receiptNumber}</span> },
    { key: 'student', header: 'Student', render: (p) => p.studentName },
    { key: 'course', header: 'Course', render: (p) => p.courseTitle },
    { key: 'paid', header: 'Paid', render: (p) => formatCurrency(p.paidAmount) },
    { key: 'debt', header: 'Debt', render: (p) => formatCurrency(p.remainingDebt) },
    { key: 'due', header: 'Due', render: (p) => formatDate(p.dueDate) },
    { key: 'status', header: 'Status', render: (p) => <Badge variant={p.status === 'Paid' ? 'emerald' : 'amber'}>{p.status}</Badge> },
  ];
  return (
    <DataTable
      data={data}
      columns={columns}
      keyExtractor={(p) => p.id}
      searchFilter={(p, q) => p.studentName.toLowerCase().includes(q) || p.receiptNumber.toLowerCase().includes(q)}
      emptyTitle={EMPTY}
      emptyDescription="No payments have been recorded."
    />
  );
};

export const ExpensesTable: React.FC<{ data: ExpenseRecord[] }> = ({ data }) => {
  const columns: Column<ExpenseRecord>[] = [
    { key: 'title', header: 'Expense', render: (e) => <span className="font-medium">{e.title}</span> },
    { key: 'cat', header: 'Category', render: (e) => e.category },
    { key: 'amount', header: 'Amount', render: (e) => formatCurrency(e.amount) },
    { key: 'date', header: 'Date', render: (e) => formatDate(e.expenseDate) },
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(e) => e.id} emptyTitle={EMPTY} emptyDescription="No expenses have been recorded." />;
};
