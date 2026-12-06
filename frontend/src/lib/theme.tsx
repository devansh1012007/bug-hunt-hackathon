import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  THEME_CANVAS_COLORS,
  getNextTheme,
  isThemeId,
  persistTheme,
  readStoredTheme,
  type ThemeId,
} from './theme-config.js'

type ThemeContextValue = {
  theme: ThemeId
  setTheme: (nextTheme: ThemeId) => void
  cycleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function applyTheme(theme: ThemeId): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme =
    theme === 'light' || theme === 'sunrise' ? 'light' : 'dark'
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (themeColor) themeColor.content = THEME_CANVAS_COLORS[theme]
}

/** Run synchronously in each application entry before React mounts. */
export function initializeTheme(): void {
  if (typeof document === 'undefined') return
  applyTheme(readStoredTheme())
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const initialTheme = readStoredTheme()
    applyTheme(initialTheme)
    return initialTheme
  })

  const setTheme = useCallback((nextTheme: ThemeId) => {
    if (!isThemeId(nextTheme)) return
    setThemeState(nextTheme)
    applyTheme(nextTheme)
    persistTheme(nextTheme)
  }, [])

  const cycleTheme = useCallback(() => {
    setTheme(getNextTheme(theme))
  }, [setTheme, theme])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return
      const nextTheme = isThemeId(event.newValue) ? event.newValue : DEFAULT_THEME
      setThemeState(nextTheme)
      applyTheme(nextTheme)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(() => ({ theme, setTheme, cycleTheme }), [theme, setTheme, cycleTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside ThemeProvider')
  return context
}
