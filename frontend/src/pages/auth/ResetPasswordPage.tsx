import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { authApi, extractApiError } from '../../lib/axios';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LanguageSwitcher } from '../../components/ui/LanguageSwitcher';

/** Opened from the link in the password reset e-mail: /reset-password?email=…&token=… */
export const ResetPasswordPage: React.FC = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const mismatch = confirm.length > 0 && confirm !== password;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return;
    setIsLoading(true);
    try {
      await authApi.resetPassword(email, token, password);
      toast(t('auth.reset.done'), 'success');
      navigate('/login', { replace: true });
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
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
          <KeyRound className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('auth.reset.title')}</h1>
        {!email || !token ? (
          <p className="mt-3 text-sm text-rose-600">{t('auth.reset.badLink')}</p>
        ) : (
          <>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{t('auth.reset.subtitle', { email })}</p>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input id="reset-password" label={t('field.NewPassword')} type="password" autoComplete="new-password" required minLength={8}
                hint={t('auth.reset.hint')} value={password} onChange={(e) => setPassword(e.target.value)} />
              <Input id="reset-confirm" label={t('auth.reset.confirm')} type="password" autoComplete="new-password" required
                error={mismatch ? t('auth.reset.mismatch') : undefined} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              <Button type="submit" isLoading={isLoading} disabled={mismatch} className="w-full" size="lg">
                {t('auth.reset.submit')}
              </Button>
            </form>
          </>
        )}
        <div className="mt-5 text-center">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('auth.backToSignIn')}
          </Link>
        </div>
      </div>
    </div>
  );
};
