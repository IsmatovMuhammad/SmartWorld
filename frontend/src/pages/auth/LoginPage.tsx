import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { extractApiError } from '../../lib/axios';
import { Button } from '../../components/ui/Button';
import { AuthError, AuthField, AuthLayout, authButtonClass, authLinkClass } from '../../components/auth/AuthLayout';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { LANGUAGES } from '../../i18n';

export const LoginPage: React.FC = () => {
  const { login, loginWithGoogle, getDefaultRouteForRole } = useAuth();
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const run = async (signIn: () => Promise<{ firstName: string; role: Parameters<typeof getDefaultRouteForRole>[0] }>) => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const profile = await signIn();
      toast(t('auth.welcomeBack', { name: profile.firstName }), 'success');
      navigate(getDefaultRouteForRole(profile.role), { replace: true });
    } catch (err) {
      const msg = extractApiError(err);
      setErrorMsg(msg);
      toast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(() => login(email, password));
  };

  const handleGoogle = (credential: string) => {
    const serverLanguage = LANGUAGES.find((l) => l.code === language)?.serverValue;
    void run(() => loginWithGoogle(credential, serverLanguage));
  };

  return (
    <AuthLayout title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
      <AuthError message={errorMsg} />

      <form onSubmit={handleSubmit} className="mt-7 space-y-5">
        <AuthField
          id="login-email"
          label={t('field.Email')}
          icon={<Mail />}
          type="email"
          required
          autoComplete="email"
          placeholder={t('auth.emailPlaceholder')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <AuthField
          id="login-password"
          label={t('field.Password')}
          icon={<Lock />}
          labelAside={
            <Link
              to="/forgot-password"
              className="-my-2 py-2 text-xs font-semibold text-violet-600 transition hover:text-violet-700 hover:underline dark:text-violet-300 dark:hover:text-violet-200"
            >
              {t('auth.login.forgot')}
            </Link>
          }
          type={showPassword ? 'text' : 'password'}
          required
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              title={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />

        <Button type="submit" isLoading={isSubmitting} size="lg" className={authButtonClass}>
          <span>{t('auth.login.submit')}</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Button>
      </form>

      <GoogleSignInButton
        onCredential={handleGoogle}
        theme={theme === 'dark' ? 'dark' : 'light'}
        locale={language}
        divider={
          <div className="my-5 flex items-center gap-3 text-xs font-medium text-slate-400">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-slate-200 dark:to-white/15" />
            {t('auth.login.or')}
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-slate-200 dark:to-white/15" />
          </div>
        }
      />

      <div className="my-6 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent dark:via-white/15" />

      <p className="text-center text-sm text-slate-500 dark:text-slate-300/80">
        {t('auth.login.newStudent')}{' '}
        <Link to="/register" className={authLinkClass}>
          {t('auth.login.createAccount')}
        </Link>
      </p>
    </AuthLayout>
  );
};
