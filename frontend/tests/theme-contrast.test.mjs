import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const tokenSource = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')

function themeTokens(themeId) {
  const marker = `:root[data-theme='${themeId}'] {`
  const start = tokenSource.indexOf(marker)
  assert.notEqual(start, -1, `Missing token block for ${themeId}`)
  const body = tokenSource.slice(start + marker.length).split('}')[0]
  return Object.fromEntries(
    [...body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((entry) => [entry[1], entry[2]]),
  )
}

function luminance(hex) {
  const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255)
  const linear = channels.map((channel) => channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4)
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}

function contrast(a, b) {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((left, right) => right - left)
  return (lighter + 0.05) / (darker + 0.05)
}

function requireContrast(theme, foreground, background, minimum, label) {
  const ratio = contrast(theme[foreground], theme[background])
  assert.ok(
    ratio >= minimum,
    `${label}: ${foreground} on ${background} is ${ratio.toFixed(2)}:1, expected at least ${minimum}:1`,
  )
}

const themes = ['dark', 'light', 'dark-pink', 'sunrise', 'classic-dark']

test('all five themes meet text and UI contrast targets on their primary surfaces', () => {
  for (const themeId of themes) {
    const theme = themeTokens(themeId)
    requireContrast(theme, 'paper', 'ink', 4.5, `${themeId} primary text on canvas`)
    requireContrast(theme, 'paper', 'panel', 4.5, `${themeId} primary text on surface`)
    requireContrast(theme, 'paper', 'panel-2', 4.5, `${themeId} primary text on secondary surface`)
    requireContrast(theme, 'muted', 'ink', 4.5, `${themeId} secondary text on canvas`)
    requireContrast(theme, 'muted', 'panel', 4.5, `${themeId} secondary text on surface`)
    requireContrast(theme, 'muted', 'panel-2', 4.5, `${themeId} secondary text on secondary surface`)
    requireContrast(theme, 'signal', 'ink', 4.5, `${themeId} signal text on canvas`)
    requireContrast(theme, 'signal', 'panel-2', 4.5, `${themeId} signal text on secondary surface`)
    requireContrast(theme, 'button-primary-text', 'pink-deep', 4.5, `${themeId} primary button text`)
    requireContrast(theme, 'flag-weave-primary', 'ink', 3, `${themeId} flag outline on canvas`)
    for (const semantic of ['ok', 'warn', 'danger', 'info']) {
      requireContrast(theme, semantic, 'ink', 4.5, `${themeId} ${semantic} text on canvas`)
      requireContrast(theme, semantic, 'panel', 4.5, `${themeId} ${semantic} text on surface`)
      requireContrast(theme, semantic, 'panel-2', 4.5, `${themeId} ${semantic} text on secondary surface`)
    }
    requireContrast(theme, 'flag-weave-primary', 'panel', 3, `${themeId} flag outline on surface`)
    requireContrast(theme, 'line-strong', 'panel', 3, `${themeId} control boundary on surface`)
    requireContrast(theme, 'line-strong', 'panel-2', 3, `${themeId} control boundary on secondary surface`)
  }
})
