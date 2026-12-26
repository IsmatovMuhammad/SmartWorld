import React, { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { ApiState } from '../../lib/useApi';
import type { TopUp } from '../../types';
import { Button } from '../ui/Button';
import { DataTable, type Column } from '../ui/DataTable';
import { AsyncView } from '../ui/PageParts';
import { TopUpReviewModal, type TopUpReview } from './TopUpReviewModal';
import { TopUpStatusBadge } from './TopUpStatusBadge';

/** Admin: the money students say they sent through Alif; the requests that wait come first. */
export const TopUpsView: React.FC<{ state: ApiState<TopUp[]> }> = ({ state }) => {
  const { t, fmt } = useLanguage();
  const [review, setReview] = useState<TopUpReview | null>(null);

  const columns: Column<TopUp>[] = [
    { key: 'date', header: t('col.date'), className: 'whitespace-nowrap', render: (x) => fmt.dateTime(x.createdAt) },
    {
      key: 'student',
      header: t('col.student'),
      render: (x) => (
        <div>
          <p className="font-medium">{x.studentName}</p>
          {x.phoneNumber && <p className="text-xs text-slate-500">{x.phoneNumber}</p>}
        </div>
      ),
    },
    { key: 'number', header: t('topUp.number'), render: (x) => <span className="font-mono text-xs break-all">{x.transactionNumber}</span> },
    {
      key: 'amount',
      header: t('topUp.claimed'),
      className: 'whitespace-nowrap',
      render: (x) => (
        <div>
          <p>{fmt.currency(x.claimedAmount)}</p>
          {x.receivedAmount != null && (
            <p className="text-xs font-semibold text-emerald-600">
              {t('topUp.received')}: {fmt.currency(x.receivedAmount)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: t('col.status'),
      render: (x) => (
        <div className="space-y-1">
          <TopUpStatusBadge status={x.status} />
          {x.rejectReason && <p className="text-xs text-slate-500">{x.rejectReason}</p>}
        </div>
      ),
    },
    {
      key: 'action',
      header: t('col.action'),
      render: (x) =>
        x.status === 'Pending' && (
          <div className="flex gap-2 md:flex-col xl:max-w-32">
            <Button size="sm" onClick={() => setReview({ topUp: x, action: 'approve' })}>{t('topUp.approve')}</Button>
            <Button size="sm" variant="outline" onClick={() => setReview({ topUp: x, action: 'reject' })}>{t('topUp.reject')}</Button>
          </div>
        ),
    },
  ];

  return (
    <AsyncView state={state}>
      {(list) => (
        <>
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(x) => x.id}
            searchPlaceholder={t('topUp.search')}
            searchFilter={(x, q) => x.studentName.toLowerCase().includes(q) || x.transactionNumber.toLowerCase().includes(q)}
            empty={{ icon: <Smartphone className="h-6 w-6" />, title: t('topUp.emptyTitle'), description: t('topUp.emptyDesc') }}
          />
          {review && (
            <TopUpReviewModal
              review={review}
              onClose={() => setReview(null)}
              onDone={(next) => {
                setReview(null);
                state.setData(next);
              }}
            />
          )}
        </>
      )}
    </AsyncView>
  );
};
