/**
 * 程式名稱：context.tsx
 * 生成日期：2026-12-05
 * 生成時間：21:38
 * 程式用途：提供 React I18nContext、I18nProvider 與 useI18n()，並整合 IndexedDB 與 localStorage 持久化語言設定
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { applyLocale, readInitialLocale, type Locale } from '../core/preferences';
import { db } from '../storage/db';
import { EN_MESSAGES } from './en';
import { ES_MESSAGES } from './es';
import { JA_MESSAGES } from './ja';
import type { Messages } from './types';
import { ZH_TW_MESSAGES } from './zhTW';

export const MESSAGES_BY_LOCALE: Record<Locale, Messages> = {
  en: EN_MESSAGES,
  'zh-TW': ZH_TW_MESSAGES,
  ja: JA_MESSAGES,
  es: ES_MESSAGES,
};

export interface I18nContextValue {
  readonly locale: Locale;
  readonly setLocale: (next: Locale) => void;
  readonly t: Messages;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => undefined,
  t: EN_MESSAGES,
});

export const I18nProvider: React.FC<{ readonly children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => readInitialLocale());

  useEffect(() => {
    applyLocale(locale);
  }, [locale]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const saved = await db.settings.get('locale');
        if (!active) return;
        if (
          saved?.value === 'zh-TW' ||
          saved?.value === 'en' ||
          saved?.value === 'ja' ||
          saved?.value === 'es'
        ) {
          setLocaleState(saved.value);
        }
      } catch {
        // Safe fallback to localStorage default
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    applyLocale(next);
    void db.settings.put({ key: 'locale', value: next }).catch(() => undefined);
  }, []);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: MESSAGES_BY_LOCALE[locale] }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
