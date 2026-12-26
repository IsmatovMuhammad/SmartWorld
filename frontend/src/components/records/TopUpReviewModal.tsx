import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import type { TopUp } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export interface TopUpReview {
  topUp: TopUp;
  action: 'approve' | 'reject';
}

/** The admin's answer to a request: how much money really came, or why it is refused. */
export const TopUpReviewModal: React.FC<{
  review: TopUpReview;
  onClose: () => void;
  /** Called with the new list of requests. */
  onDone: (list: TopUp[]) => void;
}> = ({ review: { topUp, action }, onClose, onDone }) => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  // Empty on purpose: the admin types what Alif shows, not what the student says.
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const approving = action === 'approve';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const list = approving
        ? await adminApi.approveTopUp(topUp.id, Number(amount))
        : await adminApi.rejectTopUp(topUp.id, reason.trim() || undefined);
      toast(t(approving ? 'topUp.approved' : 'topUp.rejected'), 'success');
      onDone(list);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={t(approving ? 'topUp.approveTitle' : 'topUp.rejectTitle', { name: topUp.studentName })}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm break-words text-slate-600 dark:text-slate-300">
          {t('topUp.claim', { amount: fmt.currency(topUp.claimedAmount), number: topUp.transactionNumber })}
        </p>
        {approving ? (
          <Input id="topup-received" label={`${t('topUp.received')} (${t('currency.somoni')})`} hint={t('topUp.receivedHint')} type="number" inputMode="decimal" min={0.01} max={10_000} step="0.01" required autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
        ) : (
          <Input id="topup-reason" label={t('topUp.reason')} hint={t('topUp.reasonHint')} maxLength={300} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant={approving ? 'primary' : 'danger'} isLoading={saving}>{t(approving ? 'topUp.approve' : 'topUp.reject')}</Button>
        </div>
      </form>
    </Modal>
  );
};
