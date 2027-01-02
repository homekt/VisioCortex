/**
 * 程式名稱：preferences.ts
 * 生成日期：2026-12-05
 * 生成時間：16:55
 * 程式用途：管理深淺色主題（Dark Mode）與選單／說明字型縮放（Normal / Large / XLarge）偏好狀態
 */

export type ThemeMode = 'light' | 'dark' | 'eyecare';
export type DarkPalette = 'slate' | 'graphite' | 'sage' | 'warm';
export type UiFontScale = 'normal' | 'large' | 'xlarge';
export type Locale = 'zh-TW' | 'en' | 'ja' | 'es';

const THEME_STORAGE_KEY = 'ct-theme';
const DARK_PALETTE_STORAGE_KEY = 'ct-dark-palette';
const FONT_SCALE_STORAGE_KEY = 'ct-font-scale';
const LOCALE_STORAGE_KEY = 'ct-locale';

const LOCALE_TITLES: Record<Locale, string> = {
  'zh-TW': 'VisioCortex · 視覺與大腦認知訓練 PWA',
  en: 'VisioCortex · Cognitive & Visual Trainer PWA',
  ja: 'VisioCortex · 視覚・脳認知トレーニング PWA',
  es: 'VisioCortex · Entrenador Cognitivo y Visual PWA',
};

export function readInitialThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'dark' || val === 'eyecare') return val;
    return 'light';
  } catch {
    return 'light';
  }
}

export function readInitialDarkPalette(): DarkPalette {
  if (typeof window === 'undefined') return 'slate';
  try {
    const val = window.localStorage.getItem(DARK_PALETTE_STORAGE_KEY);
    if (val === 'slate' || val === 'graphite' || val === 'sage' || val === 'warm') return val;
    return 'slate';
  } catch {
    return 'slate';
  }
}

export function applyDarkPalette(palette: DarkPalette): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.darkPalette = palette;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DARK_PALETTE_STORAGE_KEY, palette);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
}

export function readInitialFontScale(): UiFontScale {
  if (typeof window === 'undefined') return 'normal';
  try {
    const val = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
    if (val === 'large' || val === 'xlarge') return val;
    return 'normal';
  } catch {
    return 'normal';
  }
}

export function applyThemeMode(mode: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark');
    document.documentElement.classList.toggle('eyecare', mode === 'eyecare');
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
}

export function applyFontScale(scale: UiFontScale): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.fontScale = scale;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, scale);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
}

export function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'en';
  try {
    const val = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (val === 'zh-TW' || val === 'en' || val === 'ja' || val === 'es') return val;
    return 'en';
  } catch {
    return 'en';
  }
}

export function applyLocale(locale: Locale): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
    document.title = LOCALE_TITLES[locale];
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
}
