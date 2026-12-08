import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedServices } from '@/src/data/services/registry';
import { buildServiceComparison } from './compare';

test('buildServiceComparison builds localized rows and preserves official source references', () => {
  const enRows = buildServiceComparison(supportedServices, 'en');
  assert.equal(enRows.length, supportedServices.length);
  assert.ok(enRows.every((row) => row.officialSourcesCount >= 1 && row.requiredDocuments.length >= 1));

  const siRows = buildServiceComparison(supportedServices, 'si');
  assert.equal(siRows[0].name, supportedServices[0].nameSi);
});
