import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedServices } from '@/src/data/services/registry';
import { detectOutOfScopeCitizenIntent, filterServices, getRelatedServices } from './search';

test('filterServices finds services across English, Sinhala, and Tamil queries', () => {
  assert.equal(filterServices(supportedServices, 'passport')[0]?.id, 'passport-new');
  assert.equal(filterServices(supportedServices, 'විදේශ ගමන්')[0]?.id, 'passport-new');
  assert.equal(filterServices(supportedServices, 'கடவுச்சீட்டு')[0]?.id, 'passport-new');
  assert.equal(filterServices(supportedServices, 'උප්පැන්න')[0]?.id, 'birth-certificate-copy');
  assert.equal(filterServices(supportedServices, 'சாரதி')[0]?.id, 'driving-licence-new');
  assert.equal(filterServices(supportedServices, 'බදු අංකය')[0]?.id, 'tin-registration');
  assert.equal(filterServices(supportedServices, 'පොලිස් නිෂ්කාශන')[0]?.id, 'police-clearance');
  assert.equal(filterServices(supportedServices, 'தேசிய அடையாள அட்டை')[0]?.id, 'nic-first-time');
});

test('filterServices supports spelling variations, form codes, and department abbreviations', () => {
  assert.equal(filterServices(supportedServices, "driver's license")[0]?.id, 'driving-licence-new');
  assert.equal(filterServices(supportedServices, 'B63')[0]?.id, 'birth-certificate-copy');
  assert.equal(filterServices(supportedServices, 'K35A')[0]?.id, 'passport-new');
  assert.equal(filterServices(supportedServices, 'DMT')[0]?.id, 'driving-licence-new');
  assert.equal(filterServices(supportedServices, 'IRD TIN')[0]?.id, 'tin-registration');
  assert.equal(filterServices(supportedServices, 'DRP1')[0]?.id, 'nic-first-time');
});

test('filterServices filters by category and returns empty array for unmatched queries', () => {
  const onlyCivil = filterServices(supportedServices, '', 'identity_civil');
  assert.equal(onlyCivil.length, 2);
  assert.deepEqual(onlyCivil.map((s) => s.id), ['birth-certificate-copy', 'nic-first-time']);

  assert.deepEqual(filterServices(supportedServices, 'B63', 'transport_licensing'), []);
  assert.deepEqual(filterServices(supportedServices, 'nonexistent-service-xyz'), []);
});

test('detectOutOfScopeCitizenIntent provides honest department guidance without inventing procedures', () => {
  const nic = detectOutOfScopeCitizenIntent('I lost my identity card. What should I do?');
  assert.equal(nic.matched, true);
  assert.equal(nic.topic, 'nic_replacement');
  assert.ok(nic.officialUrl?.includes('drp.gov.lk'));
  assert.deepEqual(nic.relatedServiceIds, ['birth-certificate-copy', 'nic-first-time']);

  const renewal = detectOutOfScopeCitizenIntent('How do I renew my passport?');
  assert.equal(renewal.matched, true);
  assert.equal(renewal.topic, 'passport_renewal');

  assert.equal(getRelatedServices('passport-new', supportedServices).length, 5);
});
