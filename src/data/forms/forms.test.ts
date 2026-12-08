import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { findService, serviceRegistry } from '@/src/data/services/registry';
import { formMapSchema } from './schema';
import { formMapIds, getFormMap } from './index';

test('every committed form map passes the schema and points at real files, services and evidence fields', async () => {
  assert.ok(formMapIds.length > 0);
  for (const id of formMapIds) {
    const map = formMapSchema.parse(await getFormMap(id));
    assert.equal(map.id, id);
    assert.ok(existsSync(`public${map.file}`), `${map.file} exists`);
    if (map.instructionsFile) assert.ok(existsSync(`public${map.instructionsFile}`));
    for (const serviceId of map.serviceIds) assert.ok(findService(serviceId), `service ${serviceId}`);
    assert.ok(serviceRegistry.some(({ service }) => service.requirements.some((r) => r.formId === id)), 'some requirement links to this map');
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

test('K35A covers all 21 official instructions', async () => {
  const map = formMapSchema.parse(await getFormMap('k35a'));
  const numbers = new Set(map.fields.map((f) => f.officialInstruction?.replace(/[()]/g, '').split('.')[0]));
  for (let i = 1; i <= 21; i++) assert.ok(numbers.has(String(i)), `instruction (${i}) mapped`);
});
