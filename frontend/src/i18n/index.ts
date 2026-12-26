import type { LanguageCode } from '../types';
import { en } from './en';
import { ru } from './ru';
import { tg } from './tg';

/** Every key that exists in the English dictionary. ru/tg must define all of them (checked by TypeScript). */
export type TranslationKey = keyof typeof en;
export type Dictionary = Record<TranslationKey, string>;
export type TParams = Record<string, string | number>;

const dictionaries: Record<LanguageCode, Dictionary> = { en, ru, tg };

export const LANGUAGES: Array<{ code: LanguageCode; label: string; short: string; serverValue: number }> = [
  { code: 'en', label: 'English', short: 'EN', serverValue: 1 },
  { code: 'ru', label: 'Русский', short: 'RU', serverValue: 2 },
  { code: 'tg', label: 'Тоҷикӣ', short: 'TJ', serverValue: 3 },
];

/** The language before the user picks one: most students speak Tajik. */
export const DEFAULT_LANGUAGE: LanguageCode = 'tg';

export const LANG_STORAGE_KEY = 'smartworld_lang';

/** Locale used for numbers and money. Tajik uses the same separators as Russian (1 234,5). */
export const NUMBER_LOCALE: Record<LanguageCode, string> = { en: 'en-US', ru: 'ru-RU', tg: 'ru-RU' };

export function readStoredLanguage(): LanguageCode | null {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' || saved === 'ru' || saved === 'tg' ? saved : null;
  } catch {
    return null;
  }
}

export function languageFromServer(value: number | undefined | null): LanguageCode | null {
  return LANGUAGES.find((l) => l.serverValue === value)?.code ?? null;
}

// The active language, readable outside React (e.g. by the API error helper).
let currentLanguage: LanguageCode = readStoredLanguage() ?? DEFAULT_LANGUAGE;
export const getLanguage = (): LanguageCode => currentLanguage;
export const setCurrentLanguage = (lang: LanguageCode) => {
  currentLanguage = lang;
};

const warned = new Set<string>();

function interpolate(text: string, params?: TParams): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/**
 * Looks up a key. Unknown keys (only possible for keys built at runtime, e.g. enum values from the API)
 * log a warning in development and fall back to English, then to the key itself.
 */
export function translate(lang: LanguageCode, key: string, params?: TParams): string {
  const dict = dictionaries[lang] as Record<string, string>;
  let text = dict[key];
  if (text === undefined) {
    if (import.meta.env.DEV) {
      const id = `${lang}:${key}`;
      if (!warned.has(id)) {
        warned.add(id);
        console.warn(`[i18n] Missing translation key "${key}" for language "${lang}"`);
      }
    }
    text = (dictionaries.en as Record<string, string>)[key] ?? key;
  }
  return interpolate(text, params);
}

export const hasTranslation = (key: string): boolean => key in en;
