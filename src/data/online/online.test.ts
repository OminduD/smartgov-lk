import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { onlineGuideSchema } from './schema';
import { serviceRegistry } from '../services/registry';

const dir = join(process.cwd(), 'src/data/online');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const serviceIds = new Set(serviceRegistry.map((d) => d.service.id));

test('online portals exist', () => assert.ok(files.length >= 5));

for (const file of files) {
  test(`online portal ${file}`, () => {
    const raw = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    // Screens and fields come live from the portal page; nothing about them is written by hand.
    assert.deepEqual(Object.keys(raw).sort(), ['id', 'portal', 'serviceIds', 'sources', 'title']);
    const guide = onlineGuideSchema.parse(raw);
    assert.equal(`${guide.id}.json`, file);
    for (const id of guide.serviceIds) assert.ok(serviceIds.has(id), `${file}: unknown service ${id}`);
    assert.ok(guide.portal.url.startsWith('https://'));
    assert.ok(guide.sources.every((s) => s.url.startsWith('https://') || s.url.startsWith('http://')));
  });
}
