import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { LANGUAGES } from '../../i18n';
import { extractApiError } from '../../lib/axios';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LanguageSwitcher } from '../../components/ui/LanguageSwitcher';

export const RegisterPage: React.FC = () => {
  const { registerStudent } = useAuth();
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password !== confirmPassword) {
      setErrorMsg(t('auth.register.mismatch'));
      return;
    }
    setIsSubmitting(true);
    try {
      const user = await registerStudent({
        firstName,
        lastName,
        email,
        password,
        phoneNumber: phoneNumber || undefined,
        // The language chosen here becomes the account's preferred language.
        languagePreference: LANGUAGES.find((l) => l.code === language)?.serverValue,
      });
      toast(t('auth.register.welcome', { name: user.firstName }), 'success');
      navigate('/student/dashboard', { replace: true });
    } catch (err) {
      const msg = extractApiError(err);
      setErrorMsg(msg);
      toast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-[#0F1530]">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm sm:p-9 dark:border-[#232D52] dark:bg-[#141C36]"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <Link to="/login" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              {t('auth.backToSignIn')}
            </Link>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('auth.register.title')}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('auth.register.subtitle')}</p>

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input id="reg-first" label={t('field.FirstName')} required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            <Input id="reg-last" label={t('field.LastName')} required value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <Input id="reg-email" label={t('field.Email')} type="email" required placeholder={t('auth.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input id="reg-phone" label={t('form.phoneOptional')} type="tel" autoComplete="tel" placeholder="+992 90 000 0000" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input id="reg-password" label={t('field.Password')} type="password" autoComplete="new-password" required hint={t('form.passwordHint')} value={password} onChange={(e) => setPassword(e.target.value)} />
            <Input id="reg-confirm" label={t('auth.register.confirmPassword')} type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
          <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
            <span>{t('auth.register.submit')}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('auth.register.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            {t('auth.login.submit')}
          </Link>
        </p>
      </motion.div>
    </div>
  );
};
