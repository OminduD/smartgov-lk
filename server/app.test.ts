import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { deflateRawSync } from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import { syntheticPassportPdf } from '../src/data/syntheticPassport';
import { createApp } from './app';
import { getConfig, resolveApiKeys } from './config';
import type { Generate } from './ai/gemini';
import { providerError } from './ai/gemini';
import { pcmToWavBuffer, validateAudioBytes } from './ai/voice';
import { answerQuestion, detectReplyLanguage, validateCitations } from './controllers/chat';
import { extractDocxText, validateChatAttachment, validateChatImageBytes, validateDocumentBytes } from './documents/files';
import { isRecentIssueDate, readCalendarDate } from './documents/evidence';
import { findService, serviceRegistry } from '../src/data/services/registry';
import { identifyService, passportPassages, retrievePassages } from './knowledge/retrieval';
import { ApiError } from './errors';

const question = 'I need to get a passport. How do I do that?';
const answers = { scopeConfirmed: 'yes', marriedName: 'no', includeProfession: 'no' };
const evidence = [
  { id: 'req-passport-form', type: 'k35a', keys: ['fullName', 'dateOfBirth', 'identificationNumber', 'applicantSignature'] },
  { id: 'req-passport-birth-cert', type: 'birth_certificate', keys: ['fullName', 'dateOfBirth'] },
  { id: 'req-passport-nic', type: 'nic', keys: ['fullName', 'identificationNumber'] },
  { id: 'req-passport-photo-slip', type: 'photo_acknowledgment', keys: ['documentNumber'] },
];
const fields: Record<string, string> = {
  fullName: 'Mira Example', dateOfBirth: '1992-04-17', identificationNumber: 'SYNTHETIC-CASE-017',
  applicantSignature: 'present', documentNumber: 'SYNTHETIC-PHOTO-017',
};

test('provider failures map to actionable, secret-free errors', () => {
  const cases = [
    [Object.assign(new Error('opaque-provider-details'), { status: 429 }), 'AI_RATE_LIMIT'],
    [Object.assign(new Error('API_KEY_INVALID: opaque-provider-details'), { status: 400 }), 'AI_CONFIGURATION'],
    [Object.assign(new Error('opaque-provider-details'), { status: 400 }), 'AI_INPUT_REJECTED'],
    [Object.assign(new Error('opaque-provider-details'), { status: 404 }), 'AI_MODEL_UNAVAILABLE'],
    [new DOMException('opaque-provider-details', 'TimeoutError'), 'AI_TIMEOUT'],
    [new TypeError('opaque-provider-details'), 'AI_UNAVAILABLE'],
  ] as const;
  for (const [error, expected] of cases) {
    const safe = providerError(error);
    assert.equal(safe.code, expected);
    assert.doesNotMatch(safe.message, /opaque-provider-details/);
  }
});

test('service identification handles ambiguity, unrelated queries, contextual questions and scripts', () => {
  const input = { language: 'en' as const, history: [] };
  assert.equal(identifyService({ ...input, message: question }), 'passport-new');
  assert.equal(identifyService({ ...input, message: 'How do I apply?' }), 'clarify');
  assert.equal(identifyService({ ...input, message: 'How do I apply?', serviceId: 'passport-new' }), 'passport-new');
  assert.equal(identifyService({ ...input, message: 'How do I renew my passport?' }), 'passport-renewal');
  assert.equal(identifyService({ ...input, message: 'How do I get a passport for my child?' }), 'unsupported');
  assert.equal(identifyService({ ...input, message: 'Tell me a joke', serviceId: 'passport-new' }), 'clarify');
  assert.equal(identifyService({ ...input, message: 'கடவுச்சீட்டு' }), 'passport-new');
  assert.equal(identifyService({ ...input, message: 'විදේශ ගමන් බලපත්‍රය' }), 'passport-new');
  assert.equal(identifyService({ ...input, message: 'I lost my identity card' }), 'nic-replacement');
  assert.equal(identifyService({ ...input, message: 'How can I get a driving licence?' }), 'driving-licence-new');
  assert.equal(identifyService({ ...input, message: 'I need a copy of my birth certificate' }), 'birth-certificate-copy');
  assert.equal(identifyService({ ...input, message: 'I need a driving licence and a passport' }), 'clarify');
  assert.equal(identifyService({ ...input, message: 'රියදුරු බලපත්‍රය' }), 'driving-licence-new');
  assert.equal(identifyService({ ...input, message: 'பிறப்புச் சான்றிதழ் நகல்' }), 'birth-certificate-copy');
  assert.equal(identifyService({ ...input, message: 'How do I register for a TIN number?' }), 'tin-registration');
  assert.equal(identifyService({ ...input, message: 'I need a police clearance certificate' }), 'police-clearance');
  assert.equal(identifyService({ ...input, message: 'How do I apply for a first-time NIC?' }), 'nic-first-time');
  assert.equal(identifyService({ ...input, message: 'Do I need my NIC?', serviceId: 'passport-new' }), 'passport-new');
});

test('retrieval isolates services, returns query-relevant evidence, and rejects empty evidence', () => {
  const unrelated = { ...passportPassages[0], id: 'driving', serviceId: 'driving-licence', text: question, keywords: ['passport', 'apply'] };
  const matches = retrievePassages('passport-new', question, [unrelated, ...passportPassages]);
  assert.ok(matches.length);
  assert.ok(matches.every((entry) => entry.serviceId === 'passport-new'));
  assert.equal(retrievePassages('passport-new', 'Can I apply for a passport online?')[0].id, 'online-channel');
  assert.ok(retrievePassages('driving-licence-new', 'Do I need my birth certificate?').every((item) => item.serviceId === 'driving-licence-new'));
  const tamilFollowUp = retrievePassages('birth-certificate-copy', 'என்ன ஆவணங்கள் தேவை?');
  assert.ok(tamilFollowUp.some((item) => item.id === 'req-birth-b63'));
  assert.ok(tamilFollowUp.every((item) => item.serviceId === 'birth-certificate-copy'));
  assert.equal(retrievePassages('passport-new', 'How long does this take?')[0].id, 'passport-fees-time');
  assert.deepEqual(retrievePassages('passport-new', 'the'), []);
  assert.deepEqual(retrievePassages('passport-new', question, [unrelated]), []);
});

test('all official guidance is sourced and each automated requirement has a profile and a synthetic sample', () => {
  const ids = new Set<string>();
  for (const definition of serviceRegistry) {
    const sources = definition.service.officialSources;
    assert.ok(definition.steps.every(({ source }) => sources.includes(source)));
    assert.ok(definition.facts?.every(({ source }) => sources.includes(source)) ?? true);
    for (const item of definition.service.requirements) {
      assert.ok(!ids.has(item.id));
      ids.add(item.id);
      assert.ok(item.sourceIds?.length && item.sourceIds.every((id) => sources.some((source) => source.id === id && source.verificationStatus === 'verified_reference')));
      if (definition.service.readinessAvailable !== false) {
        assert.ok(definition.evidence[item.id]?.kind);
        assert.match(syntheticPassportPdf(item.id, 'complete'), /SYNTHETIC DEMO/);
      }
    }
  }
});

test('new citizen queries retrieve procedure and facts for the correct service with official citations', async () => {
  const cases = [
    ['How do I renew my passport online?', 'passport-renewal', /14–21 days/],
    ['My passport was stolen. What is the fine?', 'passport-lost', /20,000/],
    ['My passport is damaged. How do I get a replacement?', 'passport-damaged', /damaged booklet/],
    ['எனது அடையாள அட்டை தொலைந்துவிட்டது', 'nic-replacement', /12-digit/],
    ['How can I replace my damaged NIC?', 'nic-amendment', /old card/],
    ['I need a certified copy of our marriage certificate', 'marriage-certificate', /B121/],
    ['How can I register our marriage?', 'marriage-registration', /14 days/],
    ['How much is a certified death certificate copy?', 'death-certificate-copy', /250/],
    ['How do I register a death at home?', 'death-registration', /B24/],
    ['රියදුරු බලපත්‍රය අලුත් කිරීම', 'driving-licence-renewal', /fitness certificate/],
    ['How do I get a duplicate driving licence after it was stolen?', 'driving-licence-duplicate', /six months/],
    ['How do I apply for a heavy vehicle driving licence?', 'driving-licence-heavy', /at least three months/],
    ['How do I convert my UK driving licence?', 'driving-licence-foreign-conversion', /one year/],
    ['How can I obtain a Grama Niladhari character certificate?', 'grama-niladhari-residence', /verify residence/],
  ] as const;
  for (const [message, serviceId, expected] of cases) {
    assert.equal(identifyService({ message, history: [] }), serviceId, message);
    const passages = retrievePassages(serviceId, message);
    assert.ok(passages.every((passage) => passage.serviceId === serviceId), message);
    const supportingPassage = passages.find(({ text }) => expected.test(text));
    assert.ok(supportingPassage, message);
    const reply = await answerQuestion({ message }, async () => ({
      claims: [{ text: 'Verified guidance for this service.', passageIds: [supportingPassage.id] }],
      followUps: [], insufficientEvidence: false,
    }));
    assert.equal(reply.detectedServiceId, serviceId);
    assert.equal(reply.sources?.[0].url, supportingPassage.source.url);
    assert.equal(reply.structuredCard?.primaryAction?.route, `/helper/${serviceId}`);
  }
  assert.equal(identifyService({ message: 'Can I use my passport?', serviceId: 'driving-licence-renewal', history: [] }), 'driving-licence-renewal');
  assert.equal(identifyService({ message: 'I need a certified copy of my marriage certificate', serviceId: 'marriage-registration', history: [] }), 'marriage-certificate');
});

test('issue date rules reject future and invalid dates and clamp end-of-month cutoffs', () => {
  const today = new Date('2026-08-31T13:00:00Z');
  assert.equal(readCalendarDate('2026-02-30'), undefined);
  assert.equal(isRecentIssueDate('2026-02-28', 6, today), true);
  assert.equal(isRecentIssueDate('2026-02-27', 6, today), false);
  assert.equal(isRecentIssueDate('2026-09-01', 6, today), false);
});

test('auto language selects the script while explicit preference wins and facts stay scoped', async () => {
  assert.equal(detectReplyLanguage('What documents do I need?'), 'en');
  assert.equal(detectReplyLanguage('රියදුරු බලපත්‍රය'), 'si');
  const result = await answerQuestion({ message: 'பிறப்புச் சான்றிதழ் நகல்', language: 'si' }, async ({ parts }) => {
    const prompt = JSON.parse(parts[0].text!);
    assert.equal(prompt.language, 'si');
    assert.ok(prompt.passages.every(({ id }: { id: string }) => /birth|ebmd/.test(id)));
    return { claims: [{ text: 'Form B 63', passageIds: ['birth-certificate-copy-procedure-1'] }], followUps: [], insufficientEvidence: false };
  });
  assert.equal(result.language, 'si');
  assert.equal(result.sources?.[0].id, 'rgd-b63');
});

test('expanded HTTP journeys keep service, conditional rows and duplicate evidence isolated', async (t) => {
  let documentCalls = 0;
  const generate: Generate = async ({ task, parts }) => {
    const prompt = JSON.parse(parts[0].text!);
    if (task === 'chat') {
      return { claims: [{ text: 'Use the published procedure.', passageIds: [prompt.passages[0].id] }], followUps: [], insufficientEvidence: false };
    }
    documentCalls++;
    return {
      documentType: prompt.expectedKind,
      readability: 'clear',
      limitation: 'none',
      fields: prompt.requestedFields.map(({ key, presenceOnly }: { key: string; presenceOnly: boolean }) => ({
        key, certainty: 'visible',
        value: presenceOnly ? 'present' : key === 'issueDate' ? new Date().toISOString().slice(0, 10) : fields[key],
      })),
    };
  };
  const server = createApp(getConfig({ ENABLE_SYNTHETIC_ANALYSIS: 'true' }), generate).listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const post = (path: string, body: unknown) => fetch(base + path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const sessionId = randomUUID();
  const upload = (serviceId: string, requirementId: string, fixtureId = requirementId) => fetch(base + '/documents/analyze?' +
    new URLSearchParams({ sessionId, serviceId, requirementId, syntheticConsent: 'yes' }), {
    method: 'POST', headers: { 'content-type': 'application/pdf' }, body: syntheticPassportPdf(fixtureId, 'complete'),
  });
  const birth = findService('birth-certificate-copy')!.service;
  const driving = findService('driving-licence-new')!.service;
  for (const definition of [findService(birth.id)!, findService(driving.id)!]) {
    const chat = await (await post('/chat', { message: definition.suggestedQuestion, language: 'en' })).json();
    assert.equal(chat.data.detectedServiceId, definition.service.id);
    assert.ok(chat.data.sources.every(({ id }: { id: string }) => definition.service.officialSources.some((source) => source.id === id)));
  }
  const b63 = await (await upload(birth.id, 'req-birth-b63')).json();
  const repeated = await (await upload(birth.id, 'req-birth-b63')).json();
  assert.equal(repeated.data.id, b63.data.id);
  assert.equal(documentCalls, 1);
  assert.equal((await upload(birth.id, 'req-birth-payment', 'req-birth-b63')).status, 409);
  assert.equal((await upload(driving.id, 'req-birth-b63')).status, 404);
  const receipt = await (await upload(birth.id, 'req-birth-payment')).json();
  const evidenceIds = [b63.data.id, receipt.data.id];
  const assess = (serviceId: string, answers: Record<string, string>, ids = evidenceIds) =>
    post('/readiness/assess', { sessionId, serviceId, answers, evidenceIds: ids });
  const counter = await (await assess(birth.id, { scopeConfirmed: 'yes', postalDelivery: 'no' })).json();
  assert.equal(counter.data.status, 'ready_for_preparation');
  const postal = await (await assess(birth.id, { scopeConfirmed: 'yes', postalDelivery: 'yes' })).json();
  assert.equal(postal.data.overallScore, 67);
  assert.equal(postal.data.missingRequirements[0].requirementId, 'req-birth-envelope');
  assert.equal((await assess(driving.id, { scopeConfirmed: 'yes' })).status, 409);
  assert.equal((await assess(driving.id, { scopeConfirmed: 'yes', postalDelivery: 'yes' }, [])).status, 400);
  const licenceEvidence: string[] = [];
  for (const requirement of driving.requirements) {
    const result = await (await upload(driving.id, requirement.id)).json();
    assert.equal(result.data.status, 'requirement_satisfied');
    licenceEvidence.push(result.data.id);
  }
  const licence = await (await assess(driving.id, { scopeConfirmed: 'yes' }, licenceEvidence)).json();
  assert.equal(licence.data.status, 'ready_for_preparation');
  assert.equal(licence.data.overallScore, 100);
  assert.equal(licence.data.officialSources[0].id, 'dmt-new-driving');
});

test('citation validation rejects invented IDs, malformed output and model-provided links', () => {
  const passages = retrievePassages('passport-new', question);
  const claim = { text: 'Complete Form K35A.', passageIds: ['procedure-1'] };
  assert.ok(validateCitations({ claims: [claim], followUps: [], insufficientEvidence: false }, passages).sources.length);
  for (const badClaim of [
    { ...claim, passageIds: ['not-retrieved'] },
    { ...claim, passageIds: [] },
    { ...claim, text: 'Visit https://untrusted.invalid' },
  ]) assert.throws(() => validateCitations({ claims: [badClaim], followUps: [], insufficientEvidence: false }, passages), ApiError);
  assert.throws(() => validateCitations({}, passages), ApiError);
});

test('validates actual file bytes and size independently of declared MIME', () => {
  const pdf = Buffer.from(syntheticPassportPdf('req-passport-nic', 'complete'));
  assert.equal(validateDocumentBytes(pdf, 'application/pdf').mime, 'application/pdf');
  assert.throws(() => validateDocumentBytes(pdf, 'image/jpeg'), ApiError);
  assert.throws(() => validateDocumentBytes(pdf.subarray(0, 30), 'application/pdf'), ApiError);
  assert.throws(() => validateDocumentBytes(Buffer.alloc(5 * 1024 * 1024), 'application/pdf'), ApiError);
  assert.throws(() => validateDocumentBytes(pdf, 'application/zip'), ApiError);
});

test('accepts browser same-origin chat through a rewritten proxy Host and blocks cross-site chat', async (t) => {
  const server = createApp(getConfig({}), async () => ({
    claims: [{ text: 'Complete Form K35A.', passageIds: ['procedure-1'] }],
    followUps: [],
    insufficientEvidence: false,
  })).listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  await once(server, 'listening');
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (headers: Record<string, string>) => fetch(address + '/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ message: question, language: 'en' }),
  });
  const publicOrigin = 'https://civicready.example';
  const proxied = await post({ origin: publicOrigin, 'sec-fetch-site': 'same-origin' });
  assert.equal(proxied.status, 200);
  assert.equal((await proxied.json()).data.claims[0].sourceIds[0], 'passport-form');
  assert.equal((await post({ origin: address })).status, 200);
  assert.equal((await post({ origin: address, 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await post({ origin: 'null', 'sec-fetch-site': 'same-origin' })).status, 403);
  assert.equal((await post({ origin: publicOrigin, 'x-forwarded-host': 'civicready.example' })).status, 403);
});

test('HTTP passport journey with test-only Gemini adapter', async (t) => {
  let extractorMode: 'complete' | 'incomplete' | 'unreadable' | 'wrong-type' | 'mismatch' = 'complete';
  let aiCalls = 0;
  const generate: Generate = async ({ task, parts }) => {
    aiCalls++;
    if (task === 'chat') {
      if (parts[0].text?.includes('provider failure')) throw new ApiError(429, 'AI_RATE_LIMIT', 'Gemini quota exhausted.');
      return { claims: [{ text: 'Complete Form K35A.', passageIds: ['procedure-1'] }], followUps: [], insufficientEvidence: false };
    }
    const data = parts[1].inlineData;
    assert.ok(data?.data?.length);
    const contents = Buffer.from(data.data, 'base64').toString('utf8');
    const expected = evidence.find((item) => contents.trimEnd() === syntheticPassportPdf(item.id, 'complete').trimEnd());
    assert.ok(expected, 'The request sent the provided bytes to the model adapter.');
    return {
      documentType: extractorMode === 'wrong-type' ? 'other' : expected.type,
      readability: extractorMode === 'unreadable' ? 'unreadable' : 'clear',
      limitation: extractorMode === 'unreadable' ? 'blurred' : 'none',
      fields: expected.keys.map((key, index) => ({
        key, value: extractorMode === 'incomplete' && index === 0 ? null : extractorMode === 'mismatch' && key === 'dateOfBirth' ? '1993-04-17' : fields[key],
        certainty: extractorMode === 'incomplete' && index === 0 ? 'missing' : 'visible',
      })),
    };
  };
  const config = getConfig({ ENABLE_SYNTHETIC_ANALYSIS: 'true' });
  const server = createApp(config, generate).listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const json = (url: string, body: unknown) => fetch(base + url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const sessionId = randomUUID();
  let uploadVersion = 0;
  const upload = (requirementId: string) => fetch(base + '/documents/analyze?' + new URLSearchParams({ sessionId, requirementId, syntheticConsent: 'yes' }), {
    method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: syntheticPassportPdf(requirementId, 'complete') + ' '.repeat(uploadVersion++),
  });
  const assess = (evidenceIds: string[], scenario: Record<string, string> = answers) =>
    json('/readiness/assess', { sessionId, answers: scenario, evidenceIds });

  assert.equal((await fetch(base + '/health')).status, 200);
  const catalogue = await (await fetch(base + '/services')).json();
  assert.deepEqual(catalogue.data.map((service: { id: string }) => service.id), serviceRegistry.map(({ service }) => service.id));
  const replacement = await (await fetch(base + '/services/nic-replacement')).json();
  assert.equal(replacement.data.readinessAvailable, false);
  assert.ok(replacement.data.requirements.some((item: { title: string }) => /police complaint/i.test(item.title)));
  assert.equal((await json('/readiness/assess', { sessionId, serviceId: 'nic-replacement', answers: {}, evidenceIds: [] })).status, 200, 'guide-only services get a basic check');
  const checklist = await (await fetch(base + '/services/passport-new/checklist?' + new URLSearchParams(answers))).json();
  assert.equal(checklist.data.requirements.length, 4);
  assert.equal((await fetch(base + '/services/driving-licence')).status, 404);
  assert.equal((await json('/chat', { message: '', language: 'en' })).status, 400);
  assert.equal((await json('/chat', { message: 'Tell me a joke', language: 'en' })).status, 200);
  assert.ok(aiCalls >= 1, 'open questions are answered by Civic AI, not refused');
  const chat = await (await json('/chat', { message: question, language: 'en' })).json();
  assert.equal(chat.data.claims[0].sourceIds[0], 'passport-form');
  assert.equal((await json('/chat', { message: 'passport provider failure', language: 'en' })).status, 429);
  assert.equal((await fetch(base + '/health', { headers: { origin: 'https://untrusted.invalid' } })).status, 403);
  assert.equal((await assess([randomUUID()])).status, 409);
  const empty = await (await assess([])).json();
  assert.equal(empty.data.overallScore, 0);
  assert.equal(empty.data.missingRequirements.length, 4);

  const ids: string[] = [];
  for (const item of evidence) {
    const response = await upload(item.id);
    assert.equal(response.status, 200);
    const { data } = await response.json();
    assert.equal(data.status, 'requirement_satisfied');
    assert.equal(data.analysis.isSimulated, false);
    assert.ok(!JSON.stringify(data).includes('Mira Example'));
    ids.push(data.id);
  }
  const ready = await (await assess(ids)).json();
  assert.equal(ready.data.overallScore, 100);
  assert.equal(ready.data.status, 'ready_for_preparation');
  assert.ok(!JSON.stringify(ready).includes('Mira Example'));
  const unresolved = await (await assess(ids, { scopeConfirmed: 'yes' })).json();
  assert.notEqual(unresolved.data.status, 'ready_for_preparation');
  assert.deepEqual(unresolved.data.unresolvedConditions, ['marriedName', 'includeProfession']);
  const optional = await (await assess(ids, { ...answers, marriedName: 'yes' })).json();
  assert.equal(optional.data.overallScore, 80);

  for (const [mode, expected] of [
    ['incomplete', 'missing_information'], ['unreadable', 'unclear_document'],
    ['wrong-type', 'requires_correction'],
  ] as const) {
    extractorMode = mode;
    const { data } = await (await upload(evidence[1].id)).json();
    assert.equal(data.status, expected);
    assert.equal((await assess(ids)).status, 409);
    ids[1] = data.id;
    const result = await (await assess(ids)).json();
    assert.equal(result.data.overallScore, 75);
    assert.notEqual(result.data.status, 'ready_for_preparation');
  }
  extractorMode = 'mismatch';
  const changed = await (await upload(evidence[1].id)).json();
  ids[1] = changed.data.id;
  const mismatch = await (await assess(ids)).json();
  assert.equal(mismatch.data.overallScore, 50, 'both documents in a mismatch have a must-fix problem');
  assert.notEqual(mismatch.data.status, 'ready_for_preparation');
  assert.ok(mismatch.data.consistencyIssues.some((issue: { status: string }) => issue.status === 'potential_mismatch'));
  assert.equal((await fetch(base + `/documents/${ids[1]}?sessionId=${sessionId}`, { method: 'DELETE' })).status, 200);
  assert.equal((await assess(ids)).status, 409);
});

test('HTTP readiness assessment is order-independent and enforces session isolation and upload gates', async (t) => {
  const generate: Generate = async ({ task, parts }) => {
    if (task === 'chat') {
      return { claims: [{ text: 'Passport step.', passageIds: ['procedure-1'] }], followUps: [], insufficientEvidence: false };
    }
    const { targetChecklistItem } = JSON.parse((parts[0] as { text: string }).text) as { targetChecklistItem: string };
    const item = evidence.find((entry) => targetChecklistItem.toLowerCase().includes(entry.id.split('-')[2]))
      ?? evidence.find((entry) => targetChecklistItem.toLowerCase().includes('birth'))
      ?? evidence[0];
    const nameMap: Record<string, string> = {
      'req-passport-form': 'K. A. Perera',
      'req-passport-birth-cert': 'Kamal Bandara Perera',
      'req-passport-nic': 'Kasun Anura Perera',
    };
    return {
      documentType: item.type,
      readability: 'clear',
      limitation: 'none',
      fields: item.keys.map((key) => ({
        key,
        value: key === 'fullName' ? (nameMap[item.id] ?? fields.fullName) : fields[key],
        certainty: 'visible',
      })),
    };
  };

  const server = createApp(getConfig({ ENABLE_SYNTHETIC_ANALYSIS: 'true' }), generate).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  const sessionA = randomUUID();
  const sessionB = randomUUID();
  const ids: string[] = [];
  for (const [index, item] of evidence.entries()) {
    const pdf = syntheticPassportPdf(item.id, 'complete').replace('SYNTHETIC', `ORDER-${index}`);
    const res = await fetch(`${base}/documents/analyze?sessionId=${sessionA}&serviceId=passport-new&requirementId=${item.id}&syntheticConsent=yes`, {
      method: 'POST', headers: { 'content-type': 'application/pdf' }, body: pdf,
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    ids.push(body.data.id);
  }

  // Forward vs reverse evidenceIds order must produce the exact same readiness score, status, and pairwise name mismatch
  const forward = await (await fetch(`${base}/readiness/assess`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: sessionA, serviceId: 'passport-new', answers, evidenceIds: ids }),
  })).json();
  const reversed = await (await fetch(`${base}/readiness/assess`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: sessionA, serviceId: 'passport-new', answers, evidenceIds: [...ids].reverse() }),
  })).json();
  assert.equal(forward.data.overallScore, reversed.data.overallScore);
  assert.equal(forward.data.status, reversed.data.status);
  assert.equal(
    forward.data.consistencyIssues.find((i: { fieldKey: string }) => i.fieldKey === 'fullName')?.status,
    'potential_mismatch'
  );
  assert.equal(
    reversed.data.consistencyIssues.find((i: { fieldKey: string }) => i.fieldKey === 'fullName')?.status,
    'potential_mismatch'
  );

  // Cross-session evidence access must be rejected
  const crossSession = await fetch(`${base}/readiness/assess`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: sessionB, serviceId: 'passport-new', answers, evidenceIds: ids }),
  });
  assert.equal(crossSession.status, 409);

  // Unknown service and missing consent must be rejected cleanly
  assert.equal((await fetch(`${base}/services/does-not-exist`)).status, 404);
  assert.equal((await fetch(`${base}/documents/analyze?sessionId=${sessionA}&serviceId=passport-new&requirementId=req-passport-form&syntheticConsent=no`, {
    method: 'POST', headers: { 'content-type': 'application/pdf' }, body: syntheticPassportPdf('req-passport-form', 'complete'),
  })).status, 400);

  // Disabled synthetic analysis flag returns 403
  const disabledServer = createApp(getConfig({ ENABLE_SYNTHETIC_ANALYSIS: 'false' }), generate).listen(0, '127.0.0.1');
  t.after(() => disabledServer.close());
  await once(disabledServer, 'listening');
  const disabledBase = `http://127.0.0.1:${(disabledServer.address() as AddressInfo).port}/api`;
  const disabledRes = await fetch(`${disabledBase}/documents/analyze?sessionId=${sessionA}&serviceId=passport-new&requirementId=req-passport-form&syntheticConsent=yes`, {
    method: 'POST', headers: { 'content-type': 'application/pdf' }, body: syntheticPassportPdf('req-passport-form', 'complete'),
  });
  assert.equal(disabledRes.status, 403);

  // Verify newly added services (TIN, Police Clearance, First-Time NIC) checklists & chat identification
  const tinChecklist = await (await fetch(`${base}/services/tin-registration/checklist?scopeConfirmed=yes&hasEmploymentIncome=yes`)).json();
  assert.equal(tinChecklist.data.requirements.length, 3);
  const policeChecklist = await (await fetch(`${base}/services/police-clearance/checklist?scopeConfirmed=yes&nameDifference=yes`)).json();
  assert.equal(policeChecklist.data.requirements.length, 4);
  const nicChecklist = await (await fetch(`${base}/services/nic-first-time/checklist?scopeConfirmed=yes&bornAbroad=no`)).json();
  assert.equal(nicChecklist.data.requirements.length, 3);
});

test('end-to-end HTTP workflows for TIN, Police Clearance, and First-Time NIC verify chat, upload, expiry, conflicts, and 100% readiness', async (t) => {
  let stalePhoto = false;
  let mismatchAffidavit = false;
  const generate: Generate = async ({ task, parts }) => {
    const prompt = JSON.parse((parts[0] as { text: string }).text);
    if (task === 'chat') {
      return {
        claims: [{ text: 'Verified guidance from service passages.', passageIds: [prompt.passages[0].id] }],
        followUps: ['What documents do I need?'],
        insufficientEvidence: false,
      };
    }
    return {
      documentType: prompt.expectedKind,
      readability: 'clear',
      limitation: 'none',
      fields: prompt.requestedFields.map(({ key, presenceOnly }: { key: string; presenceOnly: boolean }) => ({
        key,
        certainty: 'visible',
        value: presenceOnly
          ? 'present'
          : key === 'issueDate'
          ? (stalePhoto ? '2020-01-15' : new Date().toISOString().slice(0, 10))
          : key === 'fullName' && mismatchAffidavit && prompt.expectedKind === 'affidavit'
          ? 'Different Person Name'
          : fields[key] ?? 'SYNTHETIC-VAL-01',
      })),
    };
  };

  const server = createApp(getConfig({ ENABLE_SYNTHETIC_ANALYSIS: 'true' }), generate).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const post = (path: string, body: unknown) => fetch(base + path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const upload = (sessionId: string, serviceId: string, requirementId: string) =>
    fetch(base + '/documents/analyze?' + new URLSearchParams({ sessionId, serviceId, requirementId, syntheticConsent: 'yes' }), {
      method: 'POST', headers: { 'content-type': 'application/pdf' }, body: syntheticPassportPdf(requirementId, 'complete'),
    }).then((r) => r.json());

  // 1. TIN Registration (chat -> upload NIC + Employment -> 100% ready)
  const tinChat = await (await post('/chat', { message: 'How do I register for a TIN number in Sri Lanka?', language: 'en' })).json();
  assert.equal(tinChat.data.detectedServiceId, 'tin-registration');
  assert.ok(tinChat.data.sources.some((s: { url: string }) => s.url.includes('ird.gov.lk')));
  const tinSession = randomUUID();
  const tinNic = await upload(tinSession, 'tin-registration', 'req-tin-nic');
  const tinEmp = await upload(tinSession, 'tin-registration', 'req-tin-employment');
  const tinReady = await (await post('/readiness/assess', {
    sessionId: tinSession,
    serviceId: 'tin-registration',
    answers: { scopeConfirmed: 'yes', hasEmploymentIncome: 'yes' },
    evidenceIds: [tinNic.data.id, tinEmp.data.id],
  })).json();
  assert.equal(tinReady.data.overallScore, 100);
  assert.equal(tinReady.data.status, 'ready_for_preparation');

  // 2. Police Clearance (chat -> upload 4 docs -> ready, then mismatched affidavit blocks ready)
  const polChat = await (await post('/chat', { message: 'What documents do I need for a Police Clearance Certificate?', language: 'si' })).json();
  assert.equal(polChat.data.detectedServiceId, 'police-clearance');
  assert.equal(polChat.data.language, 'si');
  const polSession = randomUUID();
  const polNic = await upload(polSession, 'police-clearance', 'req-police-nic');
  const polPass = await upload(polSession, 'police-clearance', 'req-police-passport');
  const polBirth = await upload(polSession, 'police-clearance', 'req-police-birth');
  mismatchAffidavit = true;
  const polAff = await upload(polSession, 'police-clearance', 'req-police-affidavit');
  const polConflict = await (await post('/readiness/assess', {
    sessionId: polSession,
    serviceId: 'police-clearance',
    answers: { scopeConfirmed: 'yes', nameDifference: 'yes' },
    evidenceIds: [polNic.data.id, polPass.data.id, polBirth.data.id, polAff.data.id],
  })).json();
  assert.notEqual(polConflict.data.status, 'ready_for_preparation');
  assert.ok(polConflict.data.consistencyIssues.some((i: { fieldKey: string; status: string }) => i.fieldKey === 'fullName' && i.status === 'potential_mismatch'));

  // 3. First-Time NIC (stale >6 months photo slip rejected, fresh photo slip -> 100% ready)
  const nicChat = await (await post('/chat', { message: 'How do I apply for a first-time National Identity Card (NIC)?', language: 'ta' })).json();
  assert.equal(nicChat.data.detectedServiceId, 'nic-first-time');
  assert.equal(nicChat.data.language, 'ta');
  const nicSession = randomUUID();
  const nicForm = await upload(nicSession, 'nic-first-time', 'req-nic-form');
  const nicBirth = await upload(nicSession, 'nic-first-time', 'req-nic-birth');
  stalePhoto = true;
  const nicStalePhoto = await upload(nicSession, 'nic-first-time', 'req-nic-photo');
  assert.equal(nicStalePhoto.data.status, 'requires_correction');
  assert.equal(nicStalePhoto.data.analysis.expiryStatus, 'expired');

  stalePhoto = false;
  const nicFreshPhoto = await upload(nicSession, 'nic-first-time', 'req-nic-photo');
  assert.equal(nicFreshPhoto.data.status, 'requirement_satisfied');
  const nicReady = await (await post('/readiness/assess', {
    sessionId: nicSession,
    serviceId: 'nic-first-time',
    answers: { scopeConfirmed: 'yes', bornAbroad: 'no' },
    evidenceIds: [nicForm.data.id, nicBirth.data.id, nicFreshPhoto.data.id],
  })).json();
  assert.equal(nicReady.data.overallScore, 100);
  assert.equal(nicReady.data.status, 'ready_for_preparation');
});

test('voice validation, WAV header generation, and HTTP transcribe/speak routes support Sinhala, Tamil, and English', async (t) => {
  assert.throws(() => validateAudioBytes(Buffer.alloc(128), 'text/plain'), /UNSUPPORTED_FILE|Record audio/);
  assert.throws(() => validateAudioBytes(Buffer.alloc(16), 'audio/webm'), /recording is too short/);
  assert.equal(validateAudioBytes(Buffer.alloc(128), 'audio/webm;codecs=opus').mime, 'audio/webm');

  const pcm = Buffer.alloc(480);
  const wav = pcmToWavBuffer(pcm, 24_000, 1, 16);
  assert.equal(wav.length, 44 + pcm.length);
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE');

  const generate: Generate = async ({ parts }) => {
    const inline = parts.find((part) => 'inlineData' in part && part.inlineData);
    assert.ok(inline && 'inlineData' in inline && inline.inlineData?.mimeType === 'audio/webm');
    return { transcript: 'විදේශ ගමන් බලපත්‍රය සඳහා අවශ්‍ය ලේඛන මොනවාද?', detectedLanguage: 'si' };
  };

  const synthesizeSpeech = async ({ text, language }: { text: string; language: 'en' | 'si' | 'ta' }) => {
    assert.equal(language, 'si');
    assert.match(text, /විදේශ ගමන් බලපත්‍රය/);
    return { audio: wav, mimeType: 'audio/wav' };
  };

  const server = createApp(getConfig(), generate, undefined, synthesizeSpeech).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  const transcribeRes = await fetch(`${base}/voice/transcribe?language=si`, {
    method: 'POST',
    headers: { 'content-type': 'audio/webm;codecs=opus' },
    body: Buffer.alloc(256, 1),
  });
  assert.equal(transcribeRes.status, 200);
  const transcribeJson = await transcribeRes.json();
  assert.equal(transcribeJson.ok, true);
  assert.equal(transcribeJson.data.language, 'si');
  assert.equal(transcribeJson.data.transcript, 'විදේශ ගමන් බලපත්‍රය සඳහා අවශ්‍ය ලේඛන මොනවාද?');

  const badAudioRes = await fetch(`${base}/voice/transcribe`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: Buffer.alloc(128, 1),
  });
  assert.equal(badAudioRes.status, 415);

  const speakRes = await fetch(`${base}/voice/speak`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: 'විදේශ ගමන් බලපත්‍රය සඳහා පෝරමය K35A අවශ්‍ය වේ.', language: 'si' }),
  });
  assert.equal(speakRes.status, 200);
  assert.match(speakRes.headers.get('content-type') ?? '', /^audio\/wav/);
  const spokenBytes = Buffer.from(await speakRes.arrayBuffer());
  assert.equal(spokenBytes.subarray(0, 4).toString('ascii'), 'RIFF');

  const badSpeakRes = await fetch(`${base}/voice/speak`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: '   ', language: 'si' }),
  });
  assert.equal(badSpeakRes.status, 400);
});

test('multi-key Gemini config routes chat to GEMINI_API_KEY and document/voice to dedicated keys with fallback', async (t) => {
  assert.deepEqual(
    resolveApiKeys(getConfig({ GEMINI_API_KEY: 'core-key', GEMINI_DOCUMENT_API_KEY: 'doc-key', GEMINI_VOICE_API_KEY: 'voice-key' })),
    { core: ['core-key'], document: ['doc-key'], voice: ['voice-key'] }
  );
  assert.deepEqual(
    resolveApiKeys(getConfig({ GEMINI_API_KEY: 'core-one, , core-two, core-one', GEMINI_DOCUMENT_API_KEY: '' })),
    { core: ['core-one', 'core-two'], document: ['core-one', 'core-two'], voice: ['core-one', 'core-two'] }
  );

  const docAndVoiceConfig = getConfig({ GEMINI_DOCUMENT_API_KEY: 'doc-only-key', GEMINI_VOICE_API_KEY: 'voice-only-key' });
  const server = createApp(docAndVoiceConfig).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  const healthRes = await fetch(`${base}/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.data.aiConfigured, true);
  assert.deepEqual(healthJson.data.aiFeatures, {
    chat: false,
    document: true,
    voiceInput: true,
    tts: true,
  });
});

test('two-step chat image extraction feeds extracted details into RAG chat', async (t) => {
  const validPng = Buffer.from([
    137, 80, 78, 71, 13, 10, 26, 10,
    0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137,
    0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
  ]);
  assert.equal(validateChatImageBytes(validPng, 'image/png').mime, 'image/png');
  assert.throws(() => validateChatImageBytes(validPng, 'application/pdf'), ApiError);
  assert.throws(() => validateChatImageBytes(validPng.subarray(0, 12), 'image/png'), ApiError);

  const seenTasks: string[] = [];
  let chatPromptSeen: { question?: string; service?: string; imageContext?: { documentType?: string }; passages?: { id: string }[] } | undefined;

  const generate: Generate = async ({ task, parts }) => {
    seenTasks.push(task);
    if (task === 'document') {
      const inline = parts.find((part) => 'inlineData' in part && part.inlineData);
      assert.ok(inline && 'inlineData' in inline && inline.inlineData?.mimeType === 'image/png');
      return {
        detectedServiceId: 'passport-new',
        documentType: 'Form K35A Passport Application',
        readability: 'partial',
        summary: 'Form K35A is visible, with applicant signature missing at the bottom.',
        visibleDetails: ['Form K35A header visible', 'Photo box attached'],
        missingOrUnclear: ['Applicant signature missing'],
        searchKeywords: ['k35a', 'signature', 'passport', 'documents'],
      };
    }
    chatPromptSeen = JSON.parse(parts[0].text!);
    return {
      claims: [
        { text: 'Submit the signed Form K35A along with your supporting documents.', passageIds: [chatPromptSeen!.passages![0].id] },
      ],
      followUps: ['What other documents are required?'],
      insufficientEvidence: false,
    };
  };

  const server = createApp(getConfig(), generate).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  // Step 1: Extract details from the uploaded chat image
  const imageRes = await fetch(`${base}/chat/image?language=en`, {
    method: 'POST',
    headers: { 'content-type': 'image/png' },
    body: validPng,
  });
  assert.equal(imageRes.status, 200);
  const imageJson = await imageRes.json();
  assert.equal(imageJson.ok, true);
  assert.equal(imageJson.data.detectedServiceId, 'passport-new');
  assert.equal(imageJson.data.readability, 'partial');

  // Step 2: Ask a generic follow-up question referencing only the extracted imageContext
  const chatRes = await fetch(`${base}/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: 'Is this okay?',
      language: 'en',
      imageContext: imageJson.data,
      history: [],
    }),
  });
  assert.equal(chatRes.status, 200);
  const chatJson = await chatRes.json();
  assert.equal(chatJson.ok, true);
  assert.equal(chatJson.data.detectedServiceId, 'passport-new');
  assert.ok(chatJson.data.claims.length > 0);
  assert.ok(chatJson.data.sources.length > 0);
  assert.ok(Array.isArray(chatJson.data.thoughts) && chatJson.data.thoughts.length >= 5);
  assert.ok(chatJson.data.thoughts.some((step: string) => /Reviewed the uploaded image:.*Form K35A/i.test(step)));
  assert.ok(chatJson.data.thoughts.some((step: string) => /knowledge base/i.test(step)));
  assert.ok(chatJson.data.thoughts.some((step: string) => /Verified .* official reference/i.test(step)));
  assert.deepEqual(seenTasks, ['document', 'chat']);
  assert.equal(chatPromptSeen?.imageContext?.documentType, 'Form K35A Passport Application');
});

function buildTestDocxBuffer(xml: string): Buffer {
  const name = Buffer.from('word/document.xml', 'utf8');
  const uncompressed = Buffer.from(xml, 'utf8');
  const compressed = deflateRawSync(uncompressed);

  const localHeader = Buffer.alloc(30 + name.length);
  localHeader.writeUInt32LE(0x04034b50, 0);
  localHeader.writeUInt16LE(20, 4);
  localHeader.writeUInt16LE(8, 8);
  localHeader.writeUInt32LE(compressed.length, 18);
  localHeader.writeUInt32LE(uncompressed.length, 22);
  localHeader.writeUInt16LE(name.length, 26);
  name.copy(localHeader, 30);

  const cdHeader = Buffer.alloc(46 + name.length);
  cdHeader.writeUInt32LE(0x02014b50, 0);
  cdHeader.writeUInt16LE(20, 4);
  cdHeader.writeUInt16LE(20, 6);
  cdHeader.writeUInt16LE(8, 10);
  cdHeader.writeUInt32LE(compressed.length, 20);
  cdHeader.writeUInt32LE(uncompressed.length, 24);
  cdHeader.writeUInt16LE(name.length, 28);
  cdHeader.writeUInt32LE(0, 42);
  name.copy(cdHeader, 46);

  const cdOffset = localHeader.length + compressed.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(cdHeader.length, 12);
  eocd.writeUInt32LE(cdOffset, 16);

  return Buffer.concat([localHeader, compressed, cdHeader, eocd]);
}

test('two-step document upload supports PDF, DOCX, and text files through /api/chat/attachment and /api/chat', async (t) => {
  const docxBuffer = buildTestDocxBuffer(
    '<w:document><w:body><w:p><w:r><w:t>Application for Driving Licence &amp; Medical</w:t></w:r></w:p><w:p><w:r><w:t>Applicant signature missing</w:t></w:r></w:p></w:body></w:document>'
  );
  assert.equal(
    extractDocxText(docxBuffer),
    'Application for Driving Licence & Medical\nApplicant signature missing'
  );

  const pdfBuffer = Buffer.from(syntheticPassportPdf('req-passport-form', 'complete'));
  assert.equal(validateChatAttachment(pdfBuffer, 'application/pdf', 'form.pdf').kind, 'inline');
  assert.equal(
    validateChatAttachment(docxBuffer, 'application/octet-stream', 'notes.docx').kind,
    'text'
  );
  assert.equal(
    validateChatAttachment(Buffer.from('Need help with Form K35A', 'utf8'), 'text/plain', 'notes.txt').kind,
    'text'
  );
  assert.throws(() => validateChatAttachment(Buffer.from('hello'), 'application/zip', 'archive.zip'), ApiError);

  const seenPayloads: unknown[] = [];
  const generate: Generate = async ({ task, parts }) => {
    if (task === 'document') {
      seenPayloads.push(parts[1]);
      return {
        detectedServiceId: 'driving-licence-new',
        documentType: 'Driving Licence Application Draft',
        readability: 'clear',
        summary: 'Draft mentions driving licence medical form with applicant signature missing.',
        visibleDetails: ['Medical reference mentioned'],
        missingOrUnclear: ['Applicant signature missing'],
        searchKeywords: ['driving', 'licence', 'medical', 'application'],
      };
    }
    const prompt = JSON.parse(parts[0].text!);
    return {
      claims: [
        { text: 'Bring your NTMI medical fitness certificate when applying.', passageIds: [prompt.passages[0].id] },
      ],
      followUps: ['What documents are required for a driving licence?'],
      insufficientEvidence: false,
    };
  };

  const server = createApp(getConfig(), generate).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  // DOCX upload -> extracted text part sent to Step 1
  const docxRes = await fetch(`${base}/chat/attachment?language=en&fileName=notes.docx`, {
    method: 'POST',
    headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    body: new Uint8Array(docxBuffer),
  });
  assert.equal(docxRes.status, 200);
  const docxJson = await docxRes.json();
  assert.equal(docxJson.ok, true);
  assert.equal(docxJson.data.attachmentKind, 'document');
  assert.equal(docxJson.data.detectedServiceId, 'driving-licence-new');

  // PDF upload -> inlineData PDF part sent to Step 1
  const pdfRes = await fetch(`${base}/chat/attachment?language=en&fileName=form.pdf`, {
    method: 'POST',
    headers: { 'content-type': 'application/pdf' },
    body: pdfBuffer,
  });
  assert.equal(pdfRes.status, 200);
  assert.equal(seenPayloads.length, 2);
  assert.ok('text' in (seenPayloads[0] as Record<string, unknown>));
  assert.match(String((seenPayloads[0] as { text: string }).text), /Application for Driving Licence & Medical/);
  assert.equal((seenPayloads[1] as { inlineData?: { mimeType: string } }).inlineData?.mimeType, 'application/pdf');

  // Step 2 RAG chat using DOCX context
  const chatRes = await fetch(`${base}/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: 'What is missing here?',
      language: 'en',
      imageContext: docxJson.data,
      history: [],
    }),
  });
  assert.equal(chatRes.status, 200);
  const chatJson = await chatRes.json();
  assert.equal(chatJson.ok, true);
  assert.equal(chatJson.data.detectedServiceId, 'driving-licence-new');
  assert.ok(chatJson.data.thoughts.some((step: string) => /Reviewed the uploaded document:/i.test(step)));
  assert.ok(chatJson.data.thoughts.some((step: string) => /knowledge base/i.test(step)));
});
