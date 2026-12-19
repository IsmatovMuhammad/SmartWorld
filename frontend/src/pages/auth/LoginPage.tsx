import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpenCheck, Eye, EyeOff, Globe2, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { extractApiError } from '../../lib/axios';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export const LoginPage: React.FC = () => {
  const { login, getDefaultRouteForRole } = useAuth();
  const { toast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const profile = await login(email, password);
      toast(`Welcome back, ${profile.firstName}!`, 'success');
      navigate(getDefaultRouteForRole(profile.role), { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Invalid credentials.');
      setErrorMsg(msg);
      toast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12 dark:bg-slate-950">
      {/* Left Brand & Value Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-10 text-white lg:col-span-5 lg:flex">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(79,70,229,0.28),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(14,165,233,0.18),transparent_50%)]" />
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Globe2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight">SmartWorld</span>
              <p className="text-[11px] text-slate-400">English Learning Management</p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>

        <div className="relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            Structured English Mastery · A1 to IELTS
          </div>
          <h1 className="text-3xl leading-tight font-bold tracking-tight text-white xl:text-4xl">
            One unified workspace for students, teachers, and academic leaders.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-300">
            Track real-time learning paths, interactive 10-question exercises, group attendance,
            tuition balances, and multi-branch performance in SmartWorld.
          </p>
          <div className="grid gap-3 pt-2">
            {[
              { icon: <BookOpenCheck className="h-4 w-4 text-emerald-400" />, text: 'Adaptive level progression with coin rewards & streak analytics' },
              { icon: <ShieldCheck className="h-4 w-4 text-sky-400" />, text: 'Role-isolated JWT security across SuperAdmin, Admin, Teacher & Student' },
            ].map((item, idx) => (
              <div key={idx} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-200">
                <div className="mt-0.5">{item.icon}</div>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} SmartWorld Platform · ASP.NET Core 10 &amp; React
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mx-auto w-full max-w-md"
        >
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <BrandLogo />
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Sign in to SmartWorld</h2>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                Enter your SmartWorld account credentials to access your role dashboard.
              </p>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input
                label="Email Address"
                type="email"
                required
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                isLoading={isSubmitting}
                className="w-full"
                size="lg"
              >
                <span>Sign in</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
              New student at SmartWorld?{' '}
              <Link
                to="/register"
                className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                Create student account
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
