import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedServices } from '@/src/data/services/registry';
import { filterServices, getRelatedServices } from './search';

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
  assert.deepEqual(onlyCivil.map((s) => s.id), supportedServices
    .filter((s) => s.category === 'identity_civil').map((s) => s.id));

  assert.deepEqual(filterServices(supportedServices, 'B63', 'transport_licensing'), []);
  assert.deepEqual(filterServices(supportedServices, 'nonexistent-service-xyz'), []);
});

test('citizen questions find the relevant guide in the catalogue', () => {
  const cases = [
    ['I lost my identity card. What should I do?', 'nic-replacement'],
    ['Can I replace my damaged NIC?', 'nic-amendment'],
    ['How do I renew my passport?', 'passport-renewal'],
    ['My passport was stolen', 'passport-lost'],
    ['My passport got wet', 'passport-damaged'],
    ['Need a marriage certificate copy', 'marriage-certificate'],
    ['How can I register our marriage?', 'marriage-registration'],
    ['மரணச் சான்றிதழ் நகல்', 'death-certificate-copy'],
    ['මරණය ලියාපදිංචි කරන්නේ කොහොමද?', 'death-registration'],
    ['How do I renew a driving license?', 'driving-licence-renewal'],
    ['I lost my driver’s license', 'driving-licence-duplicate'],
    ['How do I apply for a heavy vehicle driving licence?', 'driving-licence-heavy'],
    ['Convert my Australian driving licence to a Sri Lankan one', 'driving-licence-foreign-conversion'],
    ['How can I get a Grama Niladhari character certificate?', 'grama-niladhari-residence'],
  ];
  for (const [query, serviceId] of cases) {
    assert.equal(filterServices(supportedServices, query)[0]?.id, serviceId, query);
  }
  assert.ok(getRelatedServices('passport-new', supportedServices).some((s) => s.id === 'passport-renewal'));
  assert.ok(getRelatedServices('passport-new', supportedServices).every((s) => s.id !== 'passport-new'));
});
