import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse, AuthResponse, UserProfile } from '../types';
import { getLanguage, hasTranslation, translate } from '../i18n';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const ACCESS_TOKEN_KEY = 'smartworld_access_token';
const REFRESH_TOKEN_KEY = 'smartworld_refresh_token';
const USER_STORAGE_KEY = 'smartworld_user';

export const tokenStorage = {
  getAccessToken: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  getUser: (): UserProfile | null => {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  },
  setSession: (auth: AuthResponse) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, auth.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, auth.refreshToken);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(auth.user));
  },
  setUser: (user: UserProfile) => {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  },
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else if (token) prom.resolve(token);
  });
  failedQueue = [];
};

api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh-token')
    ) {
      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        tokenStorage.clear();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
              }
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post<ApiResponse<AuthResponse>>(
          `${API_BASE_URL}/auth/refresh-token`,
          { refreshToken },
        );
        const authData = res.data.data;
        if (!authData) throw new Error('Empty refresh response');
        tokenStorage.setSession(authData);
        processQueue(null, authData.accessToken);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${authData.accessToken}`;
        }
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        tokenStorage.clear();
        window.dispatchEvent(new CustomEvent('smartworld:session-expired'));
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

/**
 * Turns any API/network error into a message in the current UI language.
 * The backend returns a stable errorCode (+ errorArgs); its English message is never shown.
 */
export function extractApiError(error: unknown): string {
  const lang = getLanguage();
  const tr = (key: string, params?: Record<string, string>) => translate(lang, key, params);
  if (axios.isAxiosError(error)) {
    if (error.code === 'ERR_NETWORK' || !error.response) return tr('err.network');
    const data = error.response.data as ApiResponse<unknown> | undefined;
    const code = data?.errorCode;
    if (code) {
      const args: Record<string, string> = { ...(data?.errorArgs ?? {}) };
      if (args.field !== undefined) args.field = hasTranslation(`field.${args.field}`) ? tr(`field.${args.field}`) : args.field;
      if (args.entity !== undefined) args.entity = hasTranslation(`entity.${args.entity}`) ? tr(`entity.${args.entity}`) : args.entity;
      if (args.role !== undefined) args.role = hasTranslation(`role.${args.role}`) ? tr(`role.${args.role}`) : args.role;
      const key = `err.${code}`;
      if (hasTranslation(key)) return tr(key, args);
      if (code.startsWith('identity.')) return tr('err.identity.generic');
      return tr('err.generic');
    }
    if (error.response.status === 401) return tr('err.unauthorized');
    if (error.response.status === 403) return tr('err.forbidden');
  }
  return tr('err.generic');
}

export const authApi = {
  login: async (email: string, password: string) => {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/login', { email, password });
    return res.data.data!;
  },
  registerStudent: async (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phoneNumber?: string;
    languagePreference?: number;
  }) => {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/register', payload);
    return res.data.data!;
  },
  providers: async () => {
    const res = await api.get<ApiResponse<{ googleClientId?: string | null }>>('/auth/providers');
    return res.data.data!;
  },
  google: async (credential: string, languagePreference?: number) => {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/google', { credential, languagePreference });
    return res.data.data!;
  },
  logout: async (refreshToken?: string | null) => {
    await api.post('/auth/logout', { refreshToken });
  },
  getMe: async () => {
    const res = await api.get<ApiResponse<UserProfile>>('/auth/me');
    return res.data.data!;
  },
  updateMe: async (payload: {
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    profileImageUrl?: string;
    languagePreference: number;
  }) => {
    const res = await api.put<ApiResponse<UserProfile>>('/auth/me', payload);
    return res.data.data!;
  },
  changePassword: async (currentPassword: string, newPassword: string) => {
    const res = await api.post<ApiResponse<{ changed: boolean }>>('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return res.data;
  },
  forgotPassword: async (email: string) => {
    const res = await api.post<ApiResponse<{ sent: boolean }>>('/auth/forgot-password', { email });
    return res.data.message;
  },
  resetPassword: async (email: string, token: string, newPassword: string) => {
    const res = await api.post<ApiResponse<{ reset: boolean }>>('/auth/reset-password', {
      email,
      token,
      newPassword,
    });
    return res.data.message;
  },
};

export const healthApi = {
  check: async () => {
    const res = await api.get<
      ApiResponse<{
        application: string;
        status: string;
        databaseConnected: boolean;
        utcTime: string;
      }>
    >('/health');
    return res.data.data!;
  },
};
