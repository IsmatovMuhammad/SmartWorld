import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import type { TopUpStatus } from '../../types';
import { Badge, type BadgeVariant } from '../ui/Badge';

const VARIANT: Record<TopUpStatus, BadgeVariant> = { Pending: 'amber', Approved: 'emerald', Rejected: 'rose' };

/** Where a top-up request is now: waiting for an admin, on the balance, or refused. */
export const TopUpStatusBadge: React.FC<{ status: TopUpStatus }> = ({ status }) => {
  const { t } = useLanguage();
  return <Badge variant={VARIANT[status]}>{t(`topUp.status.${status}`)}</Badge>;
};
