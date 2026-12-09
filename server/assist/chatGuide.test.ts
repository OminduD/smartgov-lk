import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app';
import { getConfig } from '../config';
import type { Generate } from '../ai/gemini';

const extensionOrigin = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';

function startApp(t: test.TestContext, generate: Generate) {
  const server = createApp(getConfig({}), generate).listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  return once(server, 'listening').then(() => `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`);
}

test('POST /api/assist/chat answers follow-up questions in bubble with page & field context', async (t) => {
  const fakeGenerate: Generate = async ({ task, parts }) => {
    assert.equal(task, 'chat');
    const sent = JSON.parse(parts[0].text ?? '{}');
    assert.equal(sent.question, 'What should I write for Full Name?');
    assert.equal(sent.history.length, 2);
    assert.equal(sent.pageContext.fieldLabel, 'Full Name of Applicant');
    assert.equal(sent.serviceFacts.id, 'passport-new');
    return {
      topic: 'Full Name Guidance',
      reply: 'Write your full name in English block capital letters as shown on your birth certificate.',
      followUps: ['Should I include initials?', 'What if my name changed after marriage?'],
    };
  };

  const base = await startApp(t, fakeGenerate);
  const res = await fetch(`${base}/assist/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: extensionOrigin },
    body: JSON.stringify({
      message: 'What should I write for Full Name?',
      language: 'en',
      history: [
        { role: 'user', content: 'Is this for first-time passports?' },
        { role: 'assistant', content: 'Yes, Form K35A is for Sri Lankan passport applications.' },
      ],
      context: {
        title: 'Passport Application Form K35A',
        contentType: 'pdf',
        serviceId: 'passport-new',
        fieldLabel: 'Full Name of Applicant',
        whatToWrite: 'Write in block capitals.',
      },
    }),
  });

  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), extensionOrigin);
  const { data } = await res.json();
  assert.equal(data.topic, 'Full Name Guidance');
  assert.match(data.reply, /block capital/);
  assert.equal(data.followUps.length, 2);
  assert.equal(data.matchedServiceId, 'passport-new');
});

test('POST /api/assist/chat blocks unauthorized origins and empty messages', async (t) => {
  const base = await startApp(t, async () => ({ topic: 'x', reply: 'y', followUps: [] }));

  const badOrigin = await fetch(`${base}/assist/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
    body: JSON.stringify({ message: 'Hi' }),
  });
  assert.equal(badOrigin.status, 403);

  const emptyMsg = await fetch(`${base}/assist/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: extensionOrigin },
    body: JSON.stringify({ message: '   ' }),
  });
  assert.equal(emptyMsg.status, 400);
});
