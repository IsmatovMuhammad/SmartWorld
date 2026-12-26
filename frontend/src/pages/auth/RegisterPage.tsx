import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { useToast } from "../../context/ToastContext";
import { LANGUAGES } from "../../i18n";
import { extractApiError } from "../../lib/axios";
import { Button } from "../../components/ui/Button";
import {
  AuthError,
  AuthField,
  AuthLayout,
  authButtonClass,
  authLinkClass,
} from "../../components/auth/AuthLayout";

export const RegisterPage: React.FC = () => {
  const { registerStudent } = useAuth();
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password !== confirmPassword) {
      const msg = t("auth.register.mismatch");
      setErrorMsg(msg);
      // On a phone the message above the form is off the screen when the button is pressed.
      toast(msg, "error");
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
        languagePreference: LANGUAGES.find((l) => l.code === language)
          ?.serverValue,
      });
      toast(t("auth.register.welcome", { name: user.firstName }), "success");
      navigate("/student/dashboard", { replace: true });
    } catch (err) {
      const msg = extractApiError(err);
      setErrorMsg(msg);
      toast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const eyeButton = (
    <button
      type="button"
      onClick={() => setShowPassword((prev) => !prev)}
      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
      aria-label={
        showPassword ? t("auth.hidePassword") : t("auth.showPassword")
      }
      title={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
    >
      {showPassword ? (
        <EyeOff className="h-4 w-4" />
      ) : (
        <Eye className="h-4 w-4" />
      )}
    </button>
  );

  return (
    <AuthLayout
      title={t("auth.register.title")}
      subtitle={t("auth.register.subtitle")}
      cardWidth="lg"
    >
      <AuthError message={errorMsg} />

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthField
            id="reg-first"
            compact
            label={t("field.FirstName")}
            icon={<User />}
            required
            autoComplete="given-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <AuthField
            id="reg-last"
            compact
            label={t("field.LastName")}
            icon={<User />}
            required
            autoComplete="family-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <AuthField
            id="reg-email"
            compact
            label={t("field.Email")}
            icon={<Mail />}
            type="email"
            required
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <AuthField
            id="reg-phone"
            compact
            label={t("form.phoneOptional")}
            icon={<Phone />}
            type="tel"
            autoComplete="tel"
            placeholder="+992 90 000 0000"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <AuthField
            id="reg-password"
            compact
            label={t("field.Password")}
            icon={<Lock />}
            type={showPassword ? "text" : "password"}
            required
            autoComplete="new-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            trailing={eyeButton}
          />
          <AuthField
            id="reg-confirm"
            compact
            label={t("auth.register.confirmPassword")}
            icon={<ShieldCheck />}
            type={showPassword ? "text" : "password"}
            required
            autoComplete="new-password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <p className="-mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
          {t("form.passwordHint")}
        </p>

        <Button
          type="submit"
          isLoading={isSubmitting}
          size="lg"
          className={authButtonClass}
        >
          <span>{t("auth.register.submit")}</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Button>
      </form>

      <div className="my-5 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent dark:via-white/15" />

      <p className="text-center text-sm text-slate-500 dark:text-slate-300/80">
        {t("auth.register.haveAccount")}{" "}
        <Link to="/login" className={authLinkClass}>
          {t("auth.login.submit")}
        </Link>
      </p>
    </AuthLayout>
  );
};
