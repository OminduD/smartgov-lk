import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { syntheticServicePdf } from '../src/data/syntheticPassport.ts';

const port = process.env.CIVICREADY_SMOKE_PORT ?? '3099';
const backend = spawn(process.execPath, ['build/server.mjs'], {
  env: { ...process.env, NODE_ENV: 'development', PORT: port, ENABLE_SYNTHETIC_ANALYSIS: 'true' },
  stdio: 'ignore',
});
const base = `http://127.0.0.1:${port}/api`;
async function call(path, options) {
  const response = await fetch(base + path, { ...options, signal: AbortSignal.timeout(35_000) });
  const result = await response.json();
  if (!result.ok) throw new Error(`${path.split('?')[0]} returned ${response.status} ${result.error?.code ?? 'UNKNOWN'}`);
  return result.data;
}
const post = (value) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) });
const cases = [
  { serviceId: 'birth-certificate-copy', question: 'How do I get a copy of my birth certificate?', host: 'rgd.gov.lk', ids: ['req-birth-b63', 'req-birth-payment'], answers: { scopeConfirmed: 'yes', postalDelivery: 'no' }, score: 100 },
  { serviceId: 'driving-licence-new', question: 'How do I get a light vehicle driving licence?', host: 'dmt.gov.lk', ids: ['req-driving-medical'], answers: { scopeConfirmed: 'yes' }, score: 33 },
];

try {
  let health;
  for (let i = 0; i < 40 && !health; i++) {
    health = await call('/health').catch(() => undefined);
    if (!health) await delay(100);
  }
  assert.ok(health?.aiConfigured, 'Gemini is not configured or local server is unavailable.');
  for (const candidate of cases) {
    const { serviceId, question, host, ids, answers, score } = candidate;
    const response = await call('/chat', post({ message: question, language: 'en' }));
    assert.equal(response.detectedServiceId, serviceId);
    assert.ok(response.claims.length && response.sources.every((source) => new URL(source.url).hostname.replace(/^www\./, '') === host));
    const sessionId = crypto.randomUUID();
    const evidenceIds = [];
    for (const requirementId of ids) {
      const query = new URLSearchParams({ sessionId, serviceId, requirementId, syntheticConsent: 'yes' });
      const document = await call(`/documents/analyze?${query}`, {
        method: 'POST', headers: { 'content-type': 'application/pdf' }, body: syntheticServicePdf(requirementId, 'complete'),
      });
      assert.equal(document.status, 'requirement_satisfied', `${requirementId} did not pass the live field checks`);
      assert.equal(document.analysis.isSimulated, false);
      evidenceIds.push(document.id);
    }
    const report = await call('/readiness/assess', post({ sessionId, serviceId, answers, evidenceIds }));
    assert.equal(report.overallScore, score);
    assert.equal(report.status === 'ready_for_preparation', score === 100);
    console.log(`${serviceId}: live official citations, ${ids.length} synthetic PDF analysis result(s), ${score}% readiness.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Expanded live smoke failed.');
  process.exitCode = 1;
} finally {
  backend.kill();
}
