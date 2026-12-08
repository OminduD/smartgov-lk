import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app';
import { getConfig } from '../config';
import type { Generate } from '../ai/gemini';
import { CIVICREADY_EXTENSION_ID, candidateServices, isAllowedExtensionOrigin, assistFormRequest } from './formGuide';

const extension = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';

const request = {
  page: { title: 'Police clearance certificate application', host: 'example.lk', headings: ['Applicant details'] },
  fields: [
    { id: 'c0', label: 'NIC number', type: 'text', required: true },
    { id: 'c1', label: 'Full name', type: 'text', required: true },
    { id: 'c2', label: 'Email', type: 'email', required: false },
    { id: 'c3', label: 'District', type: 'select', required: false, options: ['Colombo', 'Kandy'] },
  ],
  language: 'en',
};

function startApp(t: test.TestContext, generate: Generate) {
  const server = createApp(getConfig({}), generate).listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  return once(server, 'listening').then(() => `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`);
}

const fakeGuide: Generate = async ({ task, parts }) => {
  assert.equal(task, 'assistForm');
  const sent = JSON.parse(parts[0].text ?? '{}');
  // Labels only: the request carries no field values.
  assert.ok(sent.fields.every((f: Record<string, unknown>) => !('value' in f)));
  return {
    formTitle: 'Police clearance application',
    formPurpose: 'Asks the police for a certificate about your record.',
    matchedServiceId: 'police-clearance',
    fields: sent.fields.map((f: { id: string; label: string }) => ({
      id: f.id, translatedLabel: f.label, whatToWrite: `Write your ${f.label}.`, example: 'R.K. Silva',
      kind: f.id === 'c0' ? 'nic' : f.id === 'c1' ? 'full_name' : 'text', required: false, caution: '',
    })),
  };
};

test('valid request returns grounded guidance for every field', async (t) => {
  const base = await startApp(t, fakeGuide);
  const res = await fetch(base + '/assist/form', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request),
  });
  assert.equal(res.status, 200);
  const { data } = await res.json();
  assert.equal(data.matchedServiceId, 'police-clearance');
  assert.equal(data.service.guidePath, '/helper/police-clearance');
  assert.ok(data.service.mandatoryDocuments.length > 0);
  assert.deepEqual(data.fields.map((f: { id: string }) => f.id), ['c0', 'c1', 'c2', 'c3']);
  const [nic, name, email, district] = data.fields;
  assert.equal(nic.kind, 'nic');
  assert.equal(nic.example, '200012345678', 'identity examples are fixed fictional values');
  assert.equal(nic.required, true, 'the page decides required');
  assert.equal(name.kind, 'full_name');
  assert.equal(email.kind, 'email', 'input type=email decides the kind');
  assert.equal(district.kind, 'choice');
});

test('unknown service ids and malformed requests are rejected', async (t) => {
  const base = await startApp(t, async () => ({ formTitle: 'x', formPurpose: 'y', matchedServiceId: 'made-up', fields: [] }));
  const post = (body: unknown) => fetch(base + '/assist/form', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await post(request)).status, 502);
  assert.equal((await post({ ...request, fields: [] })).status, 400);
  assert.equal((await post({ ...request, fields: [{ ...request.fields[0], value: '199612345678' }] })).status, 400, 'values are never accepted');
});

test('extension origins are allowed on /api/assist/form only', async (t) => {
  const base = await startApp(t, fakeGuide);
  const assist = await fetch(base + '/assist/form', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: extension }, body: JSON.stringify(request),
  });
  assert.equal(assist.status, 200);
  assert.equal(assist.headers.get('access-control-allow-origin'), extension);
  const chat = await fetch(base + '/chat', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: extension }, body: JSON.stringify({ message: 'passport', language: 'en' }),
  });
  assert.equal(chat.status, 403);
  assert.equal((await fetch(base + '/health', { headers: { origin: extension } })).status, 403);
  const website = await fetch(base + '/assist/form', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }, body: JSON.stringify(request),
  });
  assert.equal(website.status, 403);
  const badId = await fetch(base + '/assist/form', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'chrome-extension://not-a-real-id' }, body: JSON.stringify(request),
  });
  assert.equal(badId.status, 403);
});

test('ALLOWED_EXTENSION_IDS pins the extension ids', () => {
  assert.equal(isAllowedExtensionOrigin(extension, ''), true);
  assert.equal(isAllowedExtensionOrigin(extension, 'abcdefghijklmnopabcdefghijklmnop, ppppppppppppppppppppppppppppppppp'), true);
  assert.equal(isAllowedExtensionOrigin(extension, 'pppppppppppppppppppppppppppppppp'), false);
  assert.equal(isAllowedExtensionOrigin('chrome-extension://ABCDEFGHIJKLMNOPABCDEFGHIJKLMNOP', ''), false);
  assert.equal(isAllowedExtensionOrigin('https://abcdefghijklmnopabcdefghijklmnop', ''), false);
  assert.equal(isAllowedExtensionOrigin(undefined, ''), false);
  assert.equal(isAllowedExtensionOrigin(`chrome-extension://${CIVICREADY_EXTENSION_ID}`, CIVICREADY_EXTENSION_ID), true);
});

test('the 64 kB JSON limit applies only to /api/assist/form', async (t) => {
  const base = await startApp(t, fakeGuide);
  const post = (path: string, body: string) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  // ~30 kB of valid labels and options: too big for the usual 16 kB limit, fine here.
  const fields = Array.from({ length: 30 }, (_, i) => ({
    id: `c${i}`, label: `Field ${i} `.padEnd(190, 'x'), type: 'select', required: false,
    options: Array.from({ length: 5 }, (_, j) => `Option ${j} `.padEnd(90, 'y')),
  }));
  const medium = JSON.stringify({ ...request, fields });
  assert.ok(medium.length > 20_000 && medium.length < 64_000);
  assert.equal((await post('/assist/form', medium)).status, 200);
  assert.equal((await post('/chat', JSON.stringify({ message: 'x'.repeat(medium.length), language: 'en' }))).status, 413);
  const huge = JSON.stringify({ ...request, padding: 'z'.repeat(70_000) });
  assert.equal((await post('/assist/form', huge)).status, 413);
});

test('service candidates come from the page title before field labels', () => {
  const tin = assistFormRequest.parse({ ...request, page: { title: 'TIN registration', host: 'x.lk', headings: [] } });
  assert.deepEqual(candidateServices(tin).map((d) => d.service.id), ['tin-registration']);
  const untitled = assistFormRequest.parse({ ...request, page: { title: 'Apply', host: 'x.lk', headings: [] } });
  assert.ok(candidateServices(untitled).some((d) => d.service.id === 'nic-first-time'));
});
