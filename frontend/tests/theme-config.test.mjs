import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME,
  THEME_IDS,
  THEME_LABELS,
  THEME_STORAGE_KEY,
  getNextTheme,
  isThemeId,
  persistTheme,
  readStoredTheme,
} from '../src/lib/theme-config.js';

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    values,
  };
}

test('theme order and labels define exactly five themes', () => {
  assert.deepEqual(THEME_IDS, ['dark', 'light', 'dark-pink', 'sunrise', 'classic-dark']);
  assert.deepEqual(THEME_IDS.map((id) => THEME_LABELS[id]), ['Dark', 'Light', 'Dark Pink', 'Sunrise', 'Classic Dark']);
});

test('theme cycling advances and wraps back to Dark', () => {
  assert.equal(getNextTheme('dark'), 'light');
  assert.equal(getNextTheme('light'), 'dark-pink');
  assert.equal(getNextTheme('dark-pink'), 'sunrise');
  assert.equal(getNextTheme('sunrise'), 'classic-dark');
  assert.equal(getNextTheme('classic-dark'), 'dark');
  assert.equal(getNextTheme('unknown'), 'dark');
});

test('theme identifier validation rejects unknown values', () => {
  assert.equal(isThemeId('sunrise'), true);
  assert.equal(isThemeId('purple'), false);
  assert.equal(isThemeId(null), false);
});

test('missing or invalid stored preference falls back to Dark Pink', () => {
  assert.equal(readStoredTheme(createStorage()), DEFAULT_THEME);
  assert.equal(readStoredTheme(createStorage({ [THEME_STORAGE_KEY]: 'not-a-theme' })), DEFAULT_THEME);
});

test('valid stored preference is restored', () => {
  assert.equal(readStoredTheme(createStorage({ [THEME_STORAGE_KEY]: 'sunrise' })), 'sunrise');
});

test('persistence accepts valid themes and refuses invalid themes', () => {
  const storage = createStorage();
  assert.equal(persistTheme('classic-dark', storage), true);
  assert.equal(storage.getItem(THEME_STORAGE_KEY), 'classic-dark');
  assert.equal(persistTheme('purple', storage), false);
});

test('storage failures fall back without crashing', () => {
  const storage = {
    getItem() { throw new Error('storage blocked'); },
    setItem() { throw new Error('storage blocked'); },
  };
  assert.equal(readStoredTheme(storage), DEFAULT_THEME);
  assert.equal(persistTheme('light', storage), false);
});
