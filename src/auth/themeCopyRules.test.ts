import assert from 'node:assert/strict';
import {
  MAX_THEME_COPIES,
  canCopyTheme,
  canDeleteTheme,
  countThemeCopies,
  isThemeCopy,
  resolveThemeBaseId,
} from './themeCopyRules.ts';

assert.equal(resolveThemeBaseId('theme-souq-selia-default'), 'theme-souq-selia-default');
assert.equal(resolveThemeBaseId('theme-souq-selia-default-copy-1234'), 'theme-souq-selia-default');
assert.equal(resolveThemeBaseId('x-copy-9', 'theme-parent'), 'theme-parent');

assert.equal(isThemeCopy({ id: 'theme-a', isDefault: true }), false);
assert.equal(isThemeCopy({ id: 'theme-a-copy-1111', isDefault: false }), true);
assert.equal(isThemeCopy({ id: 'theme-a', parentThemeId: 'theme-a' }), true);

const list = [
  { id: 'theme-a' },
  { id: 'theme-a-copy-1001', parentThemeId: 'theme-a' },
  { id: 'theme-a-copy-1002', parentThemeId: 'theme-a' },
  { id: 'theme-b-copy-1', parentThemeId: 'theme-b' },
];
assert.equal(countThemeCopies(list, 'theme-a'), 2);
assert.equal(canCopyTheme(list, { id: 'theme-a' }).ok, true);
assert.equal(canDeleteTheme({ id: 'theme-a', isDefault: true }), false);
assert.equal(canDeleteTheme({ id: 'theme-a-copy-1001', isDefault: false }), true);

const full = [
  { id: 'theme-a' },
  ...Array.from({ length: MAX_THEME_COPIES }, (_, i) => ({
    id: `theme-a-copy-${1000 + i}`,
    parentThemeId: 'theme-a',
  })),
];
assert.equal(canCopyTheme(full, { id: 'theme-a' }).ok, false);

console.log('themeCopyRules ok');
