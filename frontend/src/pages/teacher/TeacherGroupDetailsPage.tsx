import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Search, UserMinus, UserPlus, Users } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { teacherApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { Group, GroupMember, StudentLookup } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, CourseBadge } from '../../components/ui/PageParts';
import { StudentProfilePanel } from '../../components/records/StudentProfilePanel';

export const TeacherGroupDetailsPage: React.FC = () => {
  const { groupId = '' } = useParams();
  const { t } = useLanguage();
  const state = useApi(() => teacherApi.group(groupId), [groupId]);

  return (
    <div className="space-y-6">
      <Link to="/teacher/groups" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> {t('teacher.groupDetails.back')}
      </Link>
      <AsyncView state={state}>{(group) => <GroupDetails group={group} onChange={(g) => state.setData(g)} />}</AsyncView>
    </div>
  );
};

const GroupDetails: React.FC<{ group: Group; onChange: (g: Group) => void }> = ({ group, onChange }) => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<GroupMember | null>(null);

  const remove = async () => {
    if (!removing) return;
    try {
      onChange(await teacherApi.removeMember(group.id, removing.studentId));
      toast(t('teacher.groupDetails.removed', { name: removing.fullName }), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setRemoving(null);
    }
  };

  const columns: Column<GroupMember>[] = [
    { key: 'name', header: t('col.student'), render: (m) => <span className="font-semibold text-slate-900 dark:text-white">{m.fullName}</span> },
    { key: 'email', header: t('col.email'), render: (m) => <span className="break-all text-xs">{m.email}</span> },
    { key: 'joined', header: t('col.joined'), render: (m) => fmt.date(m.joinedAt) },
    {
      key: 'actions',
      header: t('col.actions'),
      render: (m) => (
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => setProfileId(m.studentId)}>{t('common.profile')}</Button>
          <Button size="sm" variant="ghost" leftIcon={<UserMinus className="h-3.5 w-3.5" />} onClick={() => setRemoving(m)}>
            {t('common.remove')}
          </Button>
        </div>
      ),
    },
  ];

  const isFull = group.studentsCount >= group.maxCapacity;

  return (
    <>
      <Card className="flex flex-wrap items-start justify-between gap-4 border-l-4" style={{ borderLeftColor: group.courseColor }}>
        <div className="min-w-0 space-y-2">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{group.name}</h1>
          <div className="flex flex-wrap items-center gap-1.5">
            <CourseBadge color={group.courseColor}>{group.courseTitle}</CourseBadge>
            <Badge variant="indigo">{group.levelName}</Badge>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('teacher.groups.studentsCount', { n: group.studentsCount, max: group.maxCapacity })}
            {' · '}
            {group.schedule.length === 0
              ? t('teacher.groups.noSchedule')
              : group.schedule.map((s) => `${fmt.dayOfWeek(s.dayOfWeek)} ${s.startTime}–${s.endTime}`).join(' · ')}
          </p>
        </div>
        <Button leftIcon={<UserPlus className="h-4 w-4" />} disabled={isFull} title={isFull ? t('err.group_full') : undefined} onClick={() => setAdding(true)}>
          {t('teacher.groupDetails.addStudent')}
        </Button>
      </Card>

      <DataTable
        data={group.members}
        columns={columns}
        keyExtractor={(m) => m.studentId}
        pageSize={10}
        searchPlaceholder={t('teacher.groupDetails.search')}
        searchFilter={(m, q) => m.fullName.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)}
        onRowClick={(m) => setProfileId(m.studentId)}
        empty={{
          icon: <Users className="h-6 w-6" />,
          title: t('empty.groupStudents.title'),
          description: t('empty.groupStudents.desc'),
          actionLabel: t('teacher.groupDetails.addStudent'),
          actionIcon: <UserPlus className="h-3.5 w-3.5" />,
          onAction: () => setAdding(true),
        }}
      />

      <AddStudentModal open={adding} group={group} onClose={() => setAdding(false)} onAdded={onChange} />

      <ConfirmDialog
        open={Boolean(removing)}
        title={t('teacher.groupDetails.removeTitle')}
        message={t('teacher.groupDetails.removeConfirm', { name: removing?.fullName ?? '', group: group.name })}
        confirmLabel={t('common.remove')}
        onCancel={() => setRemoving(null)}
        onConfirm={() => void remove()}
      />

      <StudentProfilePanel studentId={profileId} viewer="Teacher" onClose={() => setProfileId(null)} />
    </>
  );
};

const AddStudentModal: React.FC<{ open: boolean; group: Group; onClose: () => void; onAdded: (g: Group) => void }> = ({ open, group, onClose, onAdded }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StudentLookup[]>([]);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      setSearched(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults([]);
      setSearched(false);
      return;
    }
    const timer = window.setTimeout(() => {
      teacherApi
        .searchStudents(query.trim())
        .then((list) => {
          setResults(list);
          setSearched(true);
        })
        .catch((err) => toast(extractApiError(err), 'error'));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, open, toast]);

  const add = async (s: StudentLookup) => {
    try {
      onAdded(await teacherApi.addMember(group.id, s.id));
      toast(t('teacher.groupDetails.added', { name: s.fullName }), 'success');
      onClose();
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('teacher.groupDetails.addTitle', { group: group.name })}>
      <div className="space-y-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('teacher.groupDetails.addHint')}</p>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('teacher.groupDetails.addPlaceholder')}
            aria-label={t('teacher.groupDetails.addPlaceholder')}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        {searched && results.length === 0 && <p className="text-xs text-slate-500">{t('teacher.groupDetails.noneFound')}</p>}
        {results.map((s) => {
          const already = group.members.some((m) => m.studentId === s.id);
          return (
            <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
              <span className="min-w-0">
                <span className="block truncate font-medium">{s.fullName}</span>
                <span className="block truncate text-xs text-slate-500">{s.email}</span>
              </span>
              <Button size="sm" disabled={already} onClick={() => void add(s)}>
                {already ? t('teacher.groupDetails.inGroup') : t('common.add')}
              </Button>
            </div>
          );
        })}
      </div>
    </Modal>
  );
};
