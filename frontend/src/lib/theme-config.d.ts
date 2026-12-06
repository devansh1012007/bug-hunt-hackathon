export type ThemeId = 'dark' | 'light' | 'dark-pink' | 'sunrise' | 'classic-dark'

export const THEME_STORAGE_KEY: 'bhctf.theme.v1'
export const THEME_IDS: readonly ThemeId[]
export const DEFAULT_THEME: ThemeId
export const THEME_CANVAS_COLORS: Readonly<Record<ThemeId, string>>
export const THEME_LABELS: Readonly<Record<ThemeId, string>>
export function isThemeId(value: unknown): value is ThemeId
export function getNextTheme(currentTheme: string): ThemeId
export function readStoredTheme(storage?: Pick<Storage, 'getItem'> | null): ThemeId
export function persistTheme(theme: ThemeId, storage?: Pick<Storage, 'setItem'> | null): boolean
