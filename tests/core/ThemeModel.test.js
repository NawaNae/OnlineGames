import test from 'node:test';
import assert from 'node:assert/strict';
import { ThemeModel } from '../../src/core/ThemeModel.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test('ThemeModel defaults to system color mode and tactile tabletop style, persisting updates', () => {
  const storage = createMemoryStorage();
  const model = new ThemeModel(storage);
  assert.deepEqual(model.getTheme(), { colorMode: 'auto', styleTheme: 'tactile' });

  model.setColorMode('dark');
  model.setStyleTheme('minimal');
  assert.deepEqual(model.getTheme(), { colorMode: 'dark', styleTheme: 'minimal' });

  // Invalid values are ignored
  model.setColorMode('neon');
  model.setStyleTheme('cyberpunk');
  assert.deepEqual(model.getTheme(), { colorMode: 'dark', styleTheme: 'minimal' });

  const reloaded = new ThemeModel(storage);
  assert.deepEqual(reloaded.getTheme(), { colorMode: 'dark', styleTheme: 'minimal' });
});

test('ThemeModel resolves effective color mode based on system preference', () => {
  const model = new ThemeModel(createMemoryStorage());
  assert.equal(model.resolveColorMode(true), 'dark');
  assert.equal(model.resolveColorMode(false), 'light');

  model.setColorMode('light');
  assert.equal(model.resolveColorMode(true), 'light');
});

test('ThemeModel persists motion mode (full | reduced) and applies data-motion', () => {
  const storage = createMemoryStorage();
  const model = new ThemeModel(storage);
  assert.equal(model.getMotionMode(), 'full');

  model.setMotionMode('reduced');
  assert.equal(model.getMotionMode(), 'reduced');

  model.setMotionMode('invalid');
  assert.equal(model.getMotionMode(), 'reduced');

  const reloaded = new ThemeModel(storage);
  assert.equal(reloaded.getMotionMode(), 'reduced');

  const fakeDoc = { documentElement: { dataset: {} } };
  reloaded.applyToDocument(fakeDoc, { matchMedia: () => ({ matches: false }) });
  assert.equal(fakeDoc.documentElement.dataset.motion, 'reduced');
});
