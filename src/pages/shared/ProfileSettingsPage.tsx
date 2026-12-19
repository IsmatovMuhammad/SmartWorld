import React, { useState } from 'react';
import { KeyRound, Save, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi, extractApiError } from '../../lib/axios';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export const ProfileSettingsPage: React.FC = () => {
  const { user, updateUserLocal } = useAuth();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '');
  const [languagePreference, setLanguagePreference] = useState<number>(user?.languagePreference ?? 1);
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
      toast('Profile updated on SmartWorld API', 'success');
    } catch (err) {
      toast(extractApiError(err, 'Could not update profile.'), 'error');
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
      toast('Password updated successfully', 'success');
    } catch (err) {
      toast(extractApiError(err, 'Could not change password.'), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Profile &amp; Settings</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Connected directly to <code className="text-xs">/api/auth/me</code> and{' '}
            <code className="text-xs">/api/auth/change-password</code>.
          </p>
        </div>
        <Badge variant="emerald">
          <UserCheck className="h-3.5 w-3.5" />
          Live Backend Sync
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Personal Information</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Role: <strong className="text-slate-800 dark:text-slate-200">{user.role}</strong> · Branch:{' '}
            {user.branchName || 'Central Campus'}
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="First Name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
              <Input
                label="Last Name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>

            <Input label="Email Address" value={user.email} disabled />

            <Input
              label="Phone Number"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+992 90 000 0000"
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Preferred Language
              </label>
              <select
                value={languagePreference}
                onChange={(e) => setLanguagePreference(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value={1}>English</option>
                <option value={2}>Русский</option>
                <option value={3}>Тоҷикӣ</option>
              </select>
            </div>

            <Button type="submit" isLoading={savingProfile} leftIcon={<Save className="h-4 w-4" />}>
              Save Profile
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Security &amp; Password</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Update your ASP.NET Core Identity password. Requires uppercase, lowercase, and at least one digit.
          </p>

          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            <Input
              label="Current Password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              label="New Password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              hint="Minimum 8 characters."
            />
            <Button
              type="submit"
              variant="secondary"
              isLoading={savingPassword}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Update Password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
