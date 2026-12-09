import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { findService, serviceRegistry } from '@/src/data/services/registry';
import { formMapSchema } from './schema';
import { formMapIds, getFormMap } from './index';

// Maps offered from another map's guide rather than linked from their own requirement (E41 is the Muslim-marriage counterpart of B121).
import { alternativeFormIds } from '../services/registry';
const alternativeMaps = Object.values(alternativeFormIds).flat();

test('every committed form map passes the schema and points at real files, services and evidence fields', async () => {
  assert.ok(formMapIds.length > 0);
  for (const id of formMapIds) {
    const map = formMapSchema.parse(await getFormMap(id));
    assert.equal(map.id, id);
    assert.ok(existsSync(`public${map.file}`), `${map.file} exists`);
    if (map.instructionsFile) assert.ok(existsSync(`public${map.instructionsFile}`));
    for (const serviceId of map.serviceIds) assert.ok(findService(serviceId), `service ${serviceId}`);
    if (!alternativeMaps.includes(id)) assert.ok(serviceRegistry.some(({ service }) => service.requirements.some((r) => r.formId === id)), 'some requirement links to this map');
    for (const field of map.fields) {
      for (const link of field.mustMatch ?? []) {
        const service = serviceRegistry.find(({ service: s }) => s.requirements.some((r) => r.id === link.requirementId))?.service;
        const requirement = service?.requirements.find((r) => r.id === link.requirementId);
        assert.ok(requirement?.requiredFields.includes(link.fieldKey), `${field.id} mustMatch ${link.requirementId}.${link.fieldKey}`);
      }
      for (const part of field.exampleParts ?? []) {
        const [y0, x0, y1, x1] = field.box;
        const [ey0, ex0, ey1, ex1] = part.box;
        assert.ok(ey0 >= y0 - 2 && ex0 >= x0 - 2 && ey1 <= y1 + 2 && ex1 <= x1 + 2, `${field.id} example part inside box`);
      }
    }
  }
});

const draftedMaps = ['b63', 'b63a', 'cr02', 'drp1', 'passport-lost-complaint', 'aswesuma-application', 'aswesuma-claim', 'aswesuma-form-b', 'b121', 'e41', 'marriage-notice'];

test('every official form we know has a registered map', () => {
  for (const id of draftedMaps) assert.ok(formMapIds.includes(id), `${id} has a loader`);
});

test('every map keeps its boxes on the page, inside known sections and pages, with guidance in both languages', async () => {
  const inPage = (box: number[]) => box.every((v) => v >= 0 && v <= 1000) && box[2] > box[0] && box[3] > box[1];
  for (const id of formMapIds) {
    const map = formMapSchema.parse(await getFormMap(id));
    const sections = new Map(map.sections.map((s) => [s.id, s]));
    map.pages.forEach((p, i) => assert.equal(p.index, i, `${id} pages are 0..n in order`));
    for (const section of map.sections) assert.ok(inPage(section.box), `${id} section ${section.id} box inside 0-1000`);
    for (const field of map.fields) {
      const where = `${id}.${field.id}`;
      assert.ok(inPage(field.box), `${where} box inside 0-1000`);
      const section = sections.get(field.sectionId);
      assert.ok(section, `${where} section ${field.sectionId} exists`);
      assert.equal(section.page, field.page, `${where} is on its section's page`);
      assert.ok(field.labelSi.trim() && field.whatToWriteSi.trim(), `${where} has Sinhala guidance`);
      for (const option of field.options ?? []) assert.ok(inPage(option.box), `${where} option ${option.label} box inside 0-1000`);
    }
  }
});

test('AI-drafted maps are flagged as not expert-reviewed and use only the fictional applicant', async () => {
  for (const id of draftedMaps) {
    const map = formMapSchema.parse(await getFormMap(id));
    assert.equal(map.reviewed, false, `${id} reviewed: false`);
    assert.ok(map.titleSi && map.titleTa && map.titleSi !== map.title && map.titleTa !== map.title, `${id} has Sinhala and Tamil titles`);
    for (const field of map.fields) {
      // Any NIC-shaped example must be the fictional A.B. Perera's (or the fictional deceased's in CR02).
      for (const nic of field.example.match(/\b\d{12}\b|\b\d{9}[VvXx]\b/g) ?? []) {
        assert.ok(['199610312345', '195803151234'].includes(nic), `${id}.${field.id} example NIC ${nic} is fictional`);
      }
    }
  }
});

test('K35A covers all 21 official instructions', async () => {
  const map = formMapSchema.parse(await getFormMap('k35a'));
  const numbers = new Set(map.fields.map((f) => f.officialInstruction?.replace(/[()]/g, '').split('.')[0]));
  for (let i = 1; i <= 21; i++) assert.ok(numbers.has(String(i)), `instruction (${i}) mapped`);
});

test('B121 sends Muslim-marriage applicants to E41, and E41 is mapped for the same service', async () => {
  const b121 = formMapSchema.parse(await getFormMap('b121'));
  const muslim = b121.fields[0].ask?.options.find((o) => o.value === 'muslim');
  assert.ok(muslim?.skip && /E41/.test(muslim.whatToWrite), 'first B121 box points Muslim marriages to E41');
  const e41 = formMapSchema.parse(await getFormMap('e41'));
  assert.deepEqual(e41.serviceIds, b121.serviceIds);
  assert.equal(findService('marriage-certificate')?.service.requirements.find((r) => r.id === 'req-marriage-certificate-1')?.formId, 'b121');
  assert.equal(findService('marriage-registration')?.service.requirements.find((r) => r.id === 'req-marriage-registration-1')?.formId, 'marriage-notice');
});
