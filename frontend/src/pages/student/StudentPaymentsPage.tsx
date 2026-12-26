import React from 'react';
import { CreditCard, PiggyBank } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { BalanceHistory } from '../../components/student/BalanceHistory';
import { TopUpPanel } from '../../components/student/TopUpPanel';
import { PaymentsTable } from '../../components/records/RecordTables';

/** The student's balance, topping it up with Alif, and where the money went. Old monthly invoices show only when there are some. */
export const StudentPaymentsPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const balance = useApi(() => studentApi.balance());
  const payments = useApi(() => studentApi.payments());

  return (
    <div className="space-y-6">
      <PageHeader title={t('student.payments.title')} />
      <AsyncView state={balance}>
        {(b) => (
          <div className="grid gap-4 sm:grid-cols-2">
            {b.totalDebt > 0 && <StatCard title={t('student.wallet.debt')} value={fmt.currency(b.totalDebt)} icon={<CreditCard className="h-5 w-5" />} accent="rose" />}
            <StatCard title={t('student.wallet.balance')} value={fmt.currency(b.somoniBalance)} icon={<PiggyBank className="h-5 w-5" />} accent="emerald" />
          </div>
        )}
      </AsyncView>
      <TopUpPanel />
      {balance.data && <BalanceHistory movements={balance.data.movements} />}
      {payments.data && payments.data.length > 0 && (
          <PaymentsTable
            data={payments.data}
            showStudent={false}
            empty={{ icon: <CreditCard className="h-6 w-6" />, title: t('empty.myPayments.title'), description: t('empty.myPayments.desc') }}
          />
      )}
    </div>
  );
};
