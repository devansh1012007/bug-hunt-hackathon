export const THEME_STORAGE_KEY = 'bhctf.theme.v1';

export const THEME_IDS = Object.freeze([
  'dark',
  'light',
  'dark-pink',
  'sunrise',
  'classic-dark',
]);

export const DEFAULT_THEME = 'dark-pink';

export const THEME_CANVAS_COLORS = Object.freeze({
  dark: '#0C1115',
  light: '#F5F9FA',
  'dark-pink': '#151015',
  sunrise: '#FFF7F2',
  'classic-dark': '#101713',
});

export const THEME_LABELS = Object.freeze({
  dark: 'Dark',
  light: 'Light',
  'dark-pink': 'Dark Pink',
  sunrise: 'Sunrise',
  'classic-dark': 'Classic Dark',
});

export function isThemeId(value) {
  return typeof value === 'string' && THEME_IDS.includes(value);
}

export function getNextTheme(currentTheme) {
  const currentIndex = THEME_IDS.indexOf(currentTheme);
  const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % THEME_IDS.length;
  return THEME_IDS[nextIndex];
}

export function readStoredTheme(storage) {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const value = target?.getItem(THEME_STORAGE_KEY);
    return isThemeId(value) ? value : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function persistTheme(theme, storage) {
  if (!isThemeId(theme)) return false;
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!target) return false;
    target.setItem(THEME_STORAGE_KEY, theme);
    return true;
  } catch {
    return false;
  }
}
