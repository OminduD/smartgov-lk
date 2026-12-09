import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app';
import { getConfig } from '../config';
import type { Generate } from '../ai/gemini';

const extensionOrigin = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';
const tinyJpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20), Buffer.from([0xff, 0xd9])]).toString('base64');

function startApp(t: test.TestContext, generate: Generate) {
  const server = createApp(getConfig({}), generate).listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  return once(server, 'listening').then(() => `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`);
}

test('POST /api/assist/content handles PDF/image captures, validates boxes, and pins fictional identity examples', async (t) => {
  const fakeGenerate: Generate = async ({ task, parts }) => {
    assert.equal(task, 'assistContent');
    assert.equal(parts.length, 2);
    assert.equal(parts[1].inlineData?.mimeType, 'image/jpeg');
    return {
      contentType: 'pdf',
      title: 'Passport Application Form K35A',
      summary: 'An application PDF for an ordinary Sri Lankan passport.',
      keyPoints: [{ title: 'Documents', detail: 'Bring your original NIC and birth certificate.' }],
      steps: ['Fill section 1 in block capitals', 'Attach two compliant photographs'],
      matchedServiceId: 'passport-new',
      fields: [
        {
          label: 'NIC Number',
          translatedLabel: 'NIC Number',
          box: [100, 100, 150, 500],
          kind: 'nic',
          required: true,
          whatToWrite: 'Enter your 12-digit or old V/X NIC number.',
          example: '911234567V',
          caution: 'Do not add spaces.',
        },
        {
          label: 'Invalid Box',
          translatedLabel: 'Invalid Box',
          box: [10, 10],
          kind: 'text',
          required: false,
          whatToWrite: 'Should be dropped because box is invalid.',
          example: 'abc',
          caution: '',
        },
        {
          label: 'Important Notice',
          translatedLabel: 'Important Notice',
          box: [200, 100, 320, 800],
          kind: 'section',
          required: false,
          whatToWrite: 'Applicants must appear in person.',
          example: 'should be cleared',
          caution: '',
        },
      ],
    };
  };

  const base = await startApp(t, fakeGenerate);
  const res = await fetch(`${base}/assist/content`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: extensionOrigin },
    body: JSON.stringify({
      mode: 'pdf',
      language: 'en',
      page: { title: 'passport.pdf', host: 'immigration.gov.lk', contentType: 'application/pdf', pageNumber: 16, totalPages: 120, partNumber: 1, totalParts: 2 },
      image: { mimeType: 'image/jpeg', data: tinyJpeg },
    }),
  });

  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), extensionOrigin);
  const { data } = await res.json();
  assert.equal(data.contentType, 'pdf');
  assert.equal(data.matchedServiceId, 'passport-new');
  assert.equal(data.service.guidePath, '/helper/passport-new');
  assert.equal(data.keyPoints.length, 1);
  assert.equal(data.steps.length, 2);
  assert.equal(data.fields.length, 2);
  assert.equal(data.fields[0].example, '200012345678', 'NIC example is replaced with fixed fictional value');
  assert.equal(data.fields[1].example, '', 'section fields never carry example values');
});

test('POST /api/assist/content works for text-only webpages and selections without images', async (t) => {
  const fakeGenerate: Generate = async ({ parts }) => {
    assert.equal(parts.length, 1);
    const sent = JSON.parse(parts[0].text ?? '{}');
    assert.equal(sent.mode, 'selection');
    assert.match(sent.page.selection, /Birth certificate/);
    return {
      contentType: 'webpage',
      title: 'Birth Certificate Copy Instructions',
      summary: 'Explains how to request a certified copy using Form B 63.',
      keyPoints: [{ title: 'Fee', detail: 'Check the Divisional Secretariat counter for the current stamp fee.' }],
      steps: ['Download or obtain Form B 63', 'Submit at the District Registrar office'],
      matchedServiceId: 'none',
      fields: [],
    };
  };

  const base = await startApp(t, fakeGenerate);
  const res = await fetch(`${base}/assist/content`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: extensionOrigin },
    body: JSON.stringify({
      mode: 'selection',
      language: 'si',
      page: {
        title: 'Registrar General Instructions',
        host: 'rgd.gov.lk',
        headings: ['Certified Copy of Birth Certificate'],
        selection: 'Birth certificate certified copies require Form B 63.',
      },
    }),
  });

  assert.equal(res.status, 200);
  const { data } = await res.json();
  assert.equal(data.contentType, 'webpage');
  assert.equal(data.fields.length, 0);
  assert.equal(data.summary.length > 0, true);
});

test('POST /api/assist/content rejects empty payloads, bad images, and unauthorized origins', async (t) => {
  const base = await startApp(t, async () => ({}));

  const emptyRes = await fetch(`${base}/assist/content`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mode: 'auto', page: {} }),
  });
  assert.equal(emptyRes.status, 400);

  const badImgRes = await fetch(`${base}/assist/content`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      mode: 'image',
      page: { title: 'photo.jpg' },
      image: { mimeType: 'image/jpeg', data: Buffer.from('not-a-valid-jpeg-at-all-1234567890').toString('base64') },
    }),
  });
  assert.equal(badImgRes.status, 415);

  const evilOriginRes = await fetch(`${base}/assist/content`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
    body: JSON.stringify({ mode: 'webpage', page: { title: 'Hello' } }),
  });
  assert.equal(evilOriginRes.status, 403);
});
