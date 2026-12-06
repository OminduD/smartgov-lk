import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { syntheticPassportPdf } from '../src/data/syntheticPassport.ts';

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
function post(value) {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) };
}
try {
  let health;
  for (let attempt = 0; attempt < 40 && !health; attempt++) {
    health = await call('/health').catch(() => undefined);
    if (!health) await delay(100);
  }
  assert.ok(health?.aiConfigured, 'Local Gemini key is not configured or the server did not start.');
  const chat = await call('/chat', post({ message: 'I need to get a passport. How do I do that?', language: 'en' }));
  assert.equal(chat.detectedServiceId, 'passport-new');
  assert.ok(chat.claims?.length && chat.sources?.every((source) => new URL(source.url).hostname.endsWith('immigration.gov.lk')));
  console.log(`Live chat verified: ${chat.claims.length} claims, ${chat.sources.length} department sources.`);
  const sessionId = crypto.randomUUID();
  const requirementId = 'req-passport-birth-cert';
  const query = new URLSearchParams({ sessionId, requirementId, syntheticConsent: 'yes' });
  const result = await call(`/documents/analyze?${query}`, {
    method: 'POST', headers: { 'Content-Type': 'application/pdf' },
    body: syntheticPassportPdf(requirementId, 'complete'),
  });
  assert.equal(result.analysis.isSimulated, false);
  assert.equal(result.status, 'requirement_satisfied');
  assert.ok(!JSON.stringify(result).includes('Mira Example'));
  const report = await call('/readiness/assess', post({
    sessionId, answers: { scopeConfirmed: 'yes', marriedName: 'no', includeProfession: 'no' },
    evidenceIds: [result.id],
  }));
  assert.equal(report.overallScore, 25);
  assert.equal(report.missingRequirements.length, 3);
  console.log('Live PDF analysis verified. One of four mandatory documents counted, with three identified as missing.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Live smoke failed.');
  process.exitCode = 1;
} finally {
  backend.kill();
}
