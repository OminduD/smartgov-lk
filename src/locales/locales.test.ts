import test from 'node:test';
import assert from 'node:assert/strict';
import en from './en.json' with { type: 'json' };
import si from './si.json' with { type: 'json' };
import ta from './ta.json' with { type: 'json' };

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [nestedKey, nestedValue] of flattenKeys(value as Record<string, unknown>, path)) {
        result.set(nestedKey, nestedValue);
      }
    } else {
      result.set(path, String(value ?? ''));
    }
  }
  return result;
}

test('en, si, and ta locale files have identical keys and non-empty translations', () => {
  const enMap = flattenKeys(en);
  const siMap = flattenKeys(si);
  const taMap = flattenKeys(ta);

  assert.deepEqual([...siMap.keys()].sort(), [...enMap.keys()].sort(), 'Sinhala locale keys must match English');
  assert.deepEqual([...taMap.keys()].sort(), [...enMap.keys()].sort(), 'Tamil locale keys must match English');

  for (const [locale, map] of [['en', enMap], ['si', siMap], ['ta', taMap]] as const) {
    for (const [key, value] of map) {
      assert.ok(value.trim().length > 0, `Empty translation for ${locale}:${key}`);
    }
  }
});
