import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../errors';
import type { Generate } from '../ai/gemini';
import { createDiscovery, htmlToText, officialHost } from './discoverService';

const draft = (sourceUrl: string, name = 'Business name registration') => ({
  isSriLankanGovernmentService: true, name, nameSi: 'ව්‍යාපාර නාම ලියාපදිංචිය', nameTa: 'வணிகப் பெயர் பதிவு',
  department: 'Provincial Registrar of Business Names', category: 'other_certificates', description: 'Register a business name.',
  eligibility: ['Anyone trading under a name that is not their own.'],
  steps: [{ text: 'Get the form from the Divisional Secretariat.', sourceUrl }, { text: 'Hand it in with the fee.', sourceUrl: 'https://made-up.gov.lk/nope' }],
  documents: [{ title: 'Application form', description: 'The registration form.', whereToGet: 'Divisional Secretariat', mandatory: true, sourceUrl }],
  fees: { text: 'Check with the office before you go.', sourceUrl }, timing: { text: 'Check with the office.', sourceUrl },
  faqs: [], sources: [{ url: sourceUrl, title: 'Business names', department: 'Western Province' }, { url: 'http://127.0.0.1/admin', title: 'x', department: 'x' }],
});

const web = (pages: Record<string, 'ok' | 'slow' | 'dead'>): typeof fetch => async (input) => {
  const url = String(input);
  const state = pages[url] ?? 'dead';
  if (state === 'slow') throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
  if (state === 'dead') throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  return new Response(`<html><head><script>x()</script></head><body><h1>Business names</h1><p>${'Register your business name at the Divisional Secretariat. '.repeat(8)}</p></body></html>`, { headers: { 'content-type': 'text/html' } });
};

test('only public .lk hosts can be cited', () => {
  assert.ok(officialHost('https://www.drc.gov.lk/'));
  assert.ok(officialHost('https://mahapola.lk/x'));
  for (const bad of ['http://127.0.0.1/', 'https://evil.com/', 'file:///etc/passwd', 'https://user:pw@x.gov.lk/', 'not a url']) assert.equal(officialHost(bad), undefined, bad);
  assert.equal(htmlToText('<p>a</p><script>bad()</script><p>b &amp; c</p>'), 'a\nb & c');
});

test('search grounding: citations that do not load are dropped and re-pointed', async () => {
  const good = 'https://www.drc.gov.lk/business';
  const generate: Generate = async () => draft(good);
  const r = await createDiscovery(generate, { fetchImpl: web({ [good]: 'ok' }), now: () => new Date('2026-12-08') }).discover({ question: 'register a business name' });
  const s = r.definition!.service;
  assert.equal(r.serviceId, 'ai-business-name-registration');
  assert.deepEqual(s.officialSources.map((x) => [x.url, x.verificationStatus]), [[good, 'verified_reference']]);
  assert.equal(s.verificationStatus, 'needs_confirmation');
  assert.equal(r.definition!.steps[1].source.url, good, 'made-up page replaced by a verified one');
  assert.equal(s.requirements[0].howToGet, 'Divisional Secretariat');
});

test('without search: reads the official pages, then drafts only from them', async () => {
  const page = 'https://www.drc.gov.lk/business';
  const calls: Array<{ search?: boolean; parts: unknown }> = [];
  const generate: Generate = async (req) => {
    calls.push({ search: req.search, parts: req.parts });
    if (req.search) throw new ApiError(503, 'SEARCH_UNAVAILABLE', 'no search');
    if (calls.length === 2) return { isSriLankanGovernmentService: true, serviceName: 'Trade licence', pages: [page, 'https://gone.gov.lk/'] };
    return draft(page, 'Trade licence');
  };
  const r = await createDiscovery(generate, { fetchImpl: web({ [page]: 'ok' }) }).discover({ question: 'how do I get a trade licence' });
  assert.equal(calls.length, 3);
  const sent = JSON.stringify(calls[2].parts);
  assert.match(sent, /officialPages/);
  assert.match(sent, /Register your business name/);
  assert.doesNotMatch(sent, /x\(\)/, 'scripts stripped');
  assert.equal(r.definition!.service.officialSources.length, 1);
});

test('a slow official site still counts, marked to confirm; dead sites and non-services are refused', async () => {
  const slow = 'https://www.drc.gov.lk/';
  let n = 0;
  const generate: Generate = async (req) => {
    n += 1;
    if (req.search) throw new ApiError(503, 'SEARCH_UNAVAILABLE', 'no search');
    if (n === 2) return { isSriLankanGovernmentService: true, serviceName: 'x', pages: [slow] };
    return draft(slow, 'Liquor licence');
  };
  const r = await createDiscovery(generate, { fetchImpl: web({ [slow]: 'slow' }) }).discover({ question: 'how to get a liquor licence' });
  assert.deepEqual(r.definition!.service.officialSources.map((x) => x.verificationStatus), ['needs_confirmation']);

  const dead: Generate = async (req) => {
    if (req.search) throw new ApiError(503, 'SEARCH_UNAVAILABLE', 'no search');
    return { isSriLankanGovernmentService: true, serviceName: 'x', pages: ['https://gone.gov.lk/'] };
  };
  await assert.rejects(createDiscovery(dead, { fetchImpl: web({}) }).discover({ question: 'some unknown permit' }), /NO_OFFICIAL_SOURCE|won't guess/);

  const notService: Generate = async () => ({ ...draft(slow), isSriLankanGovernmentService: false });
  await assert.rejects(createDiscovery(notService, { fetchImpl: web({}) }).discover({ question: 'best pizza in colombo' }), (e: ApiError) => e.code === 'NOT_A_SERVICE');
});

test('known services route to the reviewed helper without calling Gemini', async () => {
  const generate: Generate = async () => { throw new Error('should not be called'); };
  const r = await createDiscovery(generate).discover({ question: 'How do I apply for Mahapola?' });
  assert.equal(r.serviceId, 'mahapola-scholarship');
  assert.equal(r.built, false);
});
