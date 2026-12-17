import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { themeBootstrap } from '../kit/lib/theme.ts';
function boot(saved, light, blocked = false) {
  const document = { documentElement: { dataset: {} } };
  runInNewContext(themeBootstrap, { document, localStorage: { getItem() { if (blocked) throw new Error('Storage denied'); return saved; } }, matchMedia: () => ({ matches: light }) });
  return document.documentElement.dataset.theme;
}
test('saved theme wins over the system preference before rendering', () => {
  assert.equal(boot('dark', true), 'dark');
  assert.equal(boot('light', false), 'light');
});
test('first visit or invalid saved value defaults to light regardless of system theme', () => {
  assert.equal(boot(null, true), 'light');
  assert.equal(boot(null, false), 'light');
  assert.equal(boot('invalid', true), 'light');
});
test('blocked storage still applies a usable initial theme', () => {
  assert.equal(boot(null, true, true), 'light');
  assert.equal(boot(null, false, true), 'light');
});
