import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, isServerUnavailable, tokenStorage } from '../lib/axios';
import { languageFromServer, readStoredLanguage } from '../i18n';
import { useLanguage } from './LanguageContext';
import type { UserProfile, UserRole } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  loginWithGoogle: (credential: string, languagePreference?: number) => Promise<UserProfile>;
  registerStudent: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phoneNumber?: string;
    languagePreference?: number;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateUserLocal: (user: UserProfile) => void;
  getDefaultRouteForRole: (role: UserRole) => string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'SuperAdmin':
      return '/superadmin/overview';
    case 'Admin':
      return '/admin/dashboard';
    case 'Student':
    default:
      return '/student/dashboard';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => tokenStorage.getUser());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const { setLanguage } = useLanguage();

  // A language chosen on this device (also on the login page) wins; otherwise use the account's saved preference.
  const applyAccountLanguage = (profile: UserProfile) => {
    if (readStoredLanguage()) return;
    const lang = languageFromServer(profile.languagePreference);
    if (lang) setLanguage(lang);
  };

  const refreshProfile = useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const profile = await authApi.getMe();
      tokenStorage.setUser(profile);
      setUser(profile);
    } catch (err) {
      // A server that does not answer for a moment must not sign the user out.
      if (!isServerUnavailable(err)) {
        tokenStorage.clear();
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();

    const handleExpired = () => {
      setUser(null);
    };
    window.addEventListener('learning:session-expired', handleExpired);
    return () => window.removeEventListener('learning:session-expired', handleExpired);
  }, [refreshProfile]);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const auth = await authApi.login(email, password);
    tokenStorage.setSession(auth);
    setUser(auth.user);
    applyAccountLanguage(auth.user);
    return auth.user;
  };

  const loginWithGoogle = async (credential: string, languagePreference?: number): Promise<UserProfile> => {
    const auth = await authApi.google(credential, languagePreference);
    tokenStorage.setSession(auth);
    setUser(auth.user);
    applyAccountLanguage(auth.user);
    return auth.user;
  };

  const registerStudent = async (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phoneNumber?: string;
    languagePreference?: number;
  }): Promise<UserProfile> => {
    const auth = await authApi.registerStudent(payload);
    tokenStorage.setSession(auth);
    setUser(auth.user);
    return auth.user;
  };

  const logout = async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (tokenStorage.getAccessToken()) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Clear local session regardless of server network error
    } finally {
      tokenStorage.clear();
      setUser(null);
    }
  };

  const updateUserLocal = (updated: UserProfile) => {
    tokenStorage.setUser(updated);
    setUser(updated);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user && tokenStorage.getAccessToken()),
        login,
        loginWithGoogle,
        registerStudent,
        logout,
        refreshProfile,
        updateUserLocal,
        getDefaultRouteForRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
