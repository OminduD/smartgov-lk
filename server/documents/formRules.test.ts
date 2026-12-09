import test from 'node:test';
import assert from 'node:assert/strict';
import { formMapSchema } from '../../src/data/forms/schema';
import k35a from '../../src/data/forms/k35a.json';
import { dateFromParts, evaluateFormText, formRuleChecks } from './evidence';

const map = formMapSchema.parse(k35a);

test('form rules are split: visual for Gemini, text and dates for code', () => {
  const { visual, text, dates } = formRuleChecks(map);
  assert.ok(visual.some((r) => r.formFieldId === 'signature-left'));
  assert.ok(visual.every((r) => /must not touch|only one cage/i.test(r.rule)));
  assert.ok(text.some((f) => f.formFieldId === 'surname'));
  assert.deepEqual(dates.map((d) => [d.formFieldId, d.fieldKey]), [['date-of-birth', 'dateOfBirth']]);
});

test('dateFromParts reads day / month / year in printed order', () => {
  assert.equal(dateFromParts('04 / 12 / 1996'), '1996-12-04');
  assert.equal(dateFromParts('12/04/1996'), '1996-04-12');
  assert.equal(dateFromParts('12 / 13 / 1996'), undefined, 'month 13 is not a date');
  assert.equal(dateFromParts('1996'), undefined);
  assert.equal(dateFromParts(null), undefined);
});

test('BLOCK CAPITALS and phone rules are decided on the verbatim text', () => {
  const { text } = formRuleChecks(map);
  const broken = evaluateFormText(text, [
    { formFieldId: 'surname', text: 'Perera', box: [100, 100, 120, 300] },
    { formFieldId: 'other-names', text: 'ASHAN BANDARA' },
    { formFieldId: 'mobile', text: '771234567' },
    { formFieldId: 'district', text: null },
  ]);
  assert.deepEqual(broken.map((v) => [v.formFieldId, v.rule]), [['surname', 'Use BLOCK CAPITALS'], ['mobile', '10 digits starting with 0']]);
  assert.deepEqual(broken[0].box, [100, 100, 120, 300]);
});
