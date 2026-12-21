import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { authApi, extractApiError } from '../../lib/axios';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LanguageSwitcher } from '../../components/ui/LanguageSwitcher';

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
      toast(t('auth.forgot.toast'), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-[#0F1530]">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm sm:p-8 dark:border-[#232D52] dark:bg-[#141C36]">
        <div className="mb-6 flex items-center justify-between gap-3">
          <BrandLogo />
          <LanguageSwitcher />
        </div>

        {sent ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <MailCheck className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t('auth.forgot.sentTitle')}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{t('auth.forgot.sentText')}</p>
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              <ArrowLeft className="h-4 w-4" />
              {t('auth.backToSignIn')}
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('auth.forgot.title')}</h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{t('auth.forgot.subtitle')}</p>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input id="forgot-email" label={t('field.Email')} type="email" required placeholder={t('auth.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button type="submit" isLoading={isLoading} className="w-full" size="lg">
                {t('auth.forgot.submit')}
              </Button>
            </form>
            <div className="mt-5 text-center">
              <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
                <ArrowLeft className="h-3.5 w-3.5" />
                {t('auth.backToSignIn')}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
