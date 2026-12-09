import test from 'node:test';
import assert from 'node:assert/strict';
import { guideScreenshot } from './screenshot';
import { ApiError } from '../errors';
import type { Generate } from '../ai/gemini';

const png = Buffer.from('fake');
const reply = (value: unknown): Generate => (async () => value) as unknown as Generate;

test('screenshot guide: numbers boxes, keeps valid boxes, uses fixed fictional identity values', async () => {
  const guide = await guideScreenshot({ language: 'si' }, png, 'image/png', reply({
    isForm: true, title: 'Personal details', summary: 'Fill these in.', steps: ['Type your name', 'Click Next'],
    fields: [
      { label: 'Full name', box: [100, 100, 150, 600], kind: 'full_name', required: true, whatToWrite: 'Your name', example: 'A.B. PERERA' },
      { label: 'Broken', box: [10, 10], kind: 'text', required: false, whatToWrite: '', example: 'x' },
      { label: 'NIC', box: [200, 100, 250, 600], kind: 'nic', required: true, whatToWrite: 'Your NIC', example: '851234567V' },
    ],
  }));
  assert.equal(guide.fields.length, 2);
  assert.deepEqual(guide.fields.map((f) => f.n), [1, 2]);
  assert.equal(guide.fields[1].example, '200012345678');
  assert.deepEqual(guide.steps, ['Type your name', 'Click Next']);
});

test('screenshot guide: not a form is a clear 422', async () => {
  await assert.rejects(
    guideScreenshot({}, png, 'image/png', reply({ isForm: false, title: '', summary: '', steps: [], fields: [] })),
    (e: unknown) => e instanceof ApiError && e.status === 422,
  );
});
