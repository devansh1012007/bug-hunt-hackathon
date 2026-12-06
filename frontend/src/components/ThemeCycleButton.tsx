import { getNextTheme, THEME_LABELS } from '../lib/theme-config.js'
import { useTheme } from '../lib/theme'

export default function ThemeCycleButton() {
  const { theme, cycleTheme } = useTheme()
  const nextTheme = getNextTheme(theme)
  const currentLabel = THEME_LABELS[theme]
  const nextLabel = THEME_LABELS[nextTheme]

  return (
    <button
      type="button"
      className="theme-cycle"
      onClick={cycleTheme}
      aria-label={`Current theme: ${currentLabel}. Switch to ${nextLabel} theme.`}
      title={`Current theme: ${currentLabel}. Next: ${nextLabel}.`}
    >
      <span className="theme-cycle__prefix">Theme</span>
      <span className="theme-cycle__value">{currentLabel}</span>
    </button>
  )
}
