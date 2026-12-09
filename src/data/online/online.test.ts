import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { onlineGuideSchema } from './schema';
import { checkFormat } from '../../lib/online/formats';
import { serviceRegistry } from '../services/registry';

const dir = join(process.cwd(), 'src/data/online');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const serviceIds = new Set(serviceRegistry.map((d) => d.service.id));

test('online guides exist', () => assert.ok(files.length >= 5));

for (const file of files) {
  test(`online guide ${file}`, () => {
    const guide = onlineGuideSchema.parse(JSON.parse(readFileSync(join(dir, file), 'utf8')));
    assert.equal(`${guide.id}.json`, file);
    for (const id of guide.serviceIds) assert.ok(serviceIds.has(id), `${file}: unknown service ${id}`);
    assert.equal(new Set(guide.steps.map((s) => s.id)).size, guide.steps.length, 'step ids are unique');
    for (const step of guide.steps) {
      assert.equal(new Set(step.fields.map((f) => f.id)).size, step.fields.length, `${step.id}: field ids are unique`);
      for (const f of step.fields) {
        if (f.example && f.format) assert.equal(checkFormat(f.format, f.example), null, `${step.id}/${f.id}: example fails its own format`);
      }
    }
    assert.ok(guide.sources.every((s) => s.url.startsWith('https://') || s.url.startsWith('http://')));
  });
}
