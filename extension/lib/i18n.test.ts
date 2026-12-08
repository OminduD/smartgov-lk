import test from 'node:test';
import assert from 'node:assert/strict';
import { checkedKinds } from './formats.js';
import { languages, strings, t } from './i18n.js';

test('every extension string exists in English, Sinhala and Tamil', () => {
  const english = Object.keys(strings.en).sort();
  for (const { code } of languages) {
    const table = strings[code];
    assert.deepEqual(Object.keys(table).sort(), english, code);
    for (const [key, value] of Object.entries(table)) assert.ok(value.trim(), `${code}.${key} is empty`);
  }
  assert.match(strings.si.helpPage, /[඀-෿]/u);
  assert.match(strings.ta.helpPage, /[஀-௿]/u);
});

test('every on-device check has a fix hint, and placeholders are filled', () => {
  for (const kind of checkedKinds) for (const { code } of languages) assert.ok(strings[code][`format.${kind}`], `${code} format.${kind}`);
  assert.equal(t('en', 'ready', { n: 7 }), 'Help added to 7 fields. Point at a field or click its dot.');
  assert.match(t('ta', 'ready', { n: 7 }), /^7 /);
  assert.equal(t('xx', 'save'), 'Save');
});
