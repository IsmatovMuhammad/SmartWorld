import React, { useState } from 'react';
import { KeyRound, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { LANGUAGES, languageFromServer, type TranslationKey } from '../../i18n';
import { authApi, extractApiError } from '../../lib/axios';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FormSelect, PageHeader } from '../../components/ui/PageParts';

export const ProfileSettingsPage: React.FC = () => {
  const { user, updateUserLocal } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '');
  // Preselect the language currently in use, so saving keeps what the user sees.
  const [languagePreference, setLanguagePreference] = useState<number>(
    LANGUAGES.find((l) => l.code === language)?.serverValue ?? user?.languagePreference ?? 1,
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await authApi.updateMe({
        firstName,
        lastName,
        phoneNumber: phoneNumber || undefined,
        profileImageUrl: user.profileImageUrl || undefined,
        languagePreference,
      });
      updateUserLocal(updated);
      const lang = languageFromServer(languagePreference);
      if (lang) setLanguage(lang);
      toast(t('profile.saved'), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      toast(t('profile.passwordChanged'), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t('profile.title')} description={t('profile.subtitle')} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('profile.personal')}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t('profile.roleBranch', {
              role: t(`role.${user.role}` as TranslationKey),
              branch: user.branchName || t('common.dash'),
            })}
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="profile-first" label={t('field.FirstName')} required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              <Input id="profile-last" label={t('field.LastName')} required value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <Input id="profile-email" label={t('field.Email')} value={user.email} disabled />
            <Input id="profile-phone" label={t('field.PhoneNumber')} type="tel" autoComplete="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+992 90 000 0000" />
            <FormSelect id="profile-language" label={t('profile.language')} value={languagePreference} onChange={(e) => setLanguagePreference(Number(e.target.value))}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.serverValue}>{l.label}</option>
              ))}
            </FormSelect>
            <Button type="submit" isLoading={savingProfile} leftIcon={<Save className="h-4 w-4" />}>
              {t('profile.save')}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('profile.security')}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('profile.securityHint')}</p>

          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            <Input id="profile-current-password" label={t('profile.currentPassword')} type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            <Input id="profile-new-password" label={t('profile.newPassword')} type="password" autoComplete="new-password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} hint={t('form.passwordHint')} />
            <Button type="submit" variant="secondary" isLoading={savingPassword} leftIcon={<KeyRound className="h-4 w-4" />}>
              {t('profile.updatePassword')}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
