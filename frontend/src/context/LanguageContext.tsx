import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  LANG_STORAGE_KEY,
  NUMBER_LOCALE,
  DEFAULT_LANGUAGE, readStoredLanguage,
  setCurrentLanguage,
  translate,
  type TParams,
  type TranslationKey,
} from '../i18n';
import type { LanguageCode } from '../types';

export interface Formatters {
  /** 19 Dec 2026 style, month name in the current language. */
  date: (iso: string | null | undefined) => string;
  dateTime: (iso: string | null | undefined) => string;
  number: (value: number, maxFractionDigits?: number) => string;
  currency: (value: number) => string;
  /** "2026-12" -> "Dec 2026" in the current language. */
  monthYear: (yyyyMm: string) => string;
  /** "2026-12-19" -> short weekday name in the current language. */
  weekdayShort: (yyyyMmDd: string) => string;
  /** English day name from the API ("Monday") -> translated day name. */
  dayOfWeek: (englishDay: string) => string;
}

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  /** Typed lookup: unknown keys are compile errors. */
  t: (key: TranslationKey, params?: TParams) => string;
  /** Lookup for keys built at runtime (enum values etc.); warns in dev if missing. */
  tx: (key: string, params?: TParams) => string;
  fmt: Formatters;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<LanguageCode>(() => readStoredLanguage() ?? DEFAULT_LANGUAGE);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setCurrentLanguage(lang);
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Storage unavailable (private mode): the choice still applies for this session.
    }
  }, []);

  useEffect(() => {
    setCurrentLanguage(language);
    document.documentElement.lang = language === 'tg' ? 'tg' : language;
    document.title = translate(language, 'app.title');
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => {
    const t = (key: TranslationKey, params?: TParams) => translate(language, key, params);
    const tx = (key: string, params?: TParams) => translate(language, key, params);
    const pad = (n: number) => String(n).padStart(2, '0');
    const monthShort = (m: number) => translate(language, `month.short.${m}`);

    const parse = (iso: string | null | undefined): Date | null => {
      if (!iso) return null;
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? null : d;
    };
    const date = (iso: string | null | undefined) => {
      const d = parse(iso);
      if (!d) return '—';
      return language === 'en'
        ? `${monthShort(d.getMonth() + 1)} ${d.getDate()}, ${d.getFullYear()}`
        : `${d.getDate()} ${monthShort(d.getMonth() + 1)} ${d.getFullYear()}`;
    };

    const fmt: Formatters = {
      date,
      dateTime: (iso) => {
        const d = parse(iso);
        return d ? `${date(iso)}, ${pad(d.getHours())}:${pad(d.getMinutes())}` : '—';
      },
      number: (v, maxFractionDigits = 0) =>
        new Intl.NumberFormat(NUMBER_LOCALE[language], { maximumFractionDigits: maxFractionDigits }).format(v),
      // All money in Learning is in Tajik somoni.
      currency: (v) =>
        `${new Intl.NumberFormat(NUMBER_LOCALE[language], { maximumFractionDigits: 2 }).format(v)} ${translate(language, 'currency.somoni')}`,
      monthYear: (ym) => {
        const [y, m] = ym.split('-').map(Number);
        return y && m ? `${monthShort(m)} ${y}` : ym;
      },
      weekdayShort: (ymd) => {
        const [y, m, d] = ymd.split('-').map(Number);
        if (!y || !m || !d) return ymd;
        return translate(language, `weekday.short.${new Date(y, m - 1, d).getDay()}`);
      },
      dayOfWeek: (day) => translate(language, `day.${day}`),
    };

    return { language, setLanguage, t, tx, fmt };
  }, [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
