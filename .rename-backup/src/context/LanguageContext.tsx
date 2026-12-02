/**
 * LanguageContext.tsx
 *
 * Provides the active locale and t() translation helper to all components
 * inside PublicLayout and EmergencyLayout.
 *
 * Locale is persisted in localStorage ("aims-locale").
 * The <html lang> attribute is kept in sync automatically.
 * For Urdu (rtl) the <html dir> attribute is also updated.
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import {
  Locale,
  LandingTranslations,
  LOCALES,
  LOCALE_OPTIONS,
} from '../i18n/landing';

export type { Locale };
export { LOCALE_OPTIONS };

interface LanguageContextType {
  locale: Locale;
  setLocale: (l: Locale) => void;
  /** Look up a translation key */
  t: (key: keyof LandingTranslations) => string;
  /** Text direction for the current locale */
  dir: 'ltr' | 'rtl';
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'aims-locale';

function getSavedLocale(): Locale {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v && v in LOCALES) return v as Locale;
  } catch {}
  return 'en';
}

function applyHtmlAttrs(locale: Locale) {
  const opt = LOCALE_OPTIONS.find(o => o.value === locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = opt?.dir ?? 'ltr';
}

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(getSavedLocale);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch {}
    applyHtmlAttrs(l);
  }, []);

  // Apply on mount
  useEffect(() => { applyHtmlAttrs(locale); }, [locale]);

  const t = useCallback(
    (key: keyof LandingTranslations) => LOCALES[locale][key],
    [locale],
  );

  const opt = LOCALE_OPTIONS.find(o => o.value === locale);

  return (
    <LanguageContext.Provider value={{ locale, setLocale, t, dir: opt?.dir ?? 'ltr' }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextType {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return ctx;
}
