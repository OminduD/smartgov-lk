import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const executable = process.env.CIVICREADY_CHROMIUM;
if (!executable) throw new Error('Set CIVICREADY_CHROMIUM to an installed Chromium or headless-shell executable.');
const profile = await mkdtemp(join(tmpdir(), 'civicready-browser-'));
const port = process.env.CIVICREADY_BROWSER_PORT ?? '3098';
const base = `http://127.0.0.1:${port}`;
const backend = spawn(process.execPath, ['scripts/start.mjs'], {
  env: { ...process.env, PORT: port, ENABLE_SYNTHETIC_ANALYSIS: 'true' }, stdio: 'ignore',
});
const chrome = spawn(executable, [
  '--headless', '--disable-gpu', '--disable-background-networking', '--remote-debugging-port=0',
  ...(process.env.CIVICREADY_BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
  `--user-data-dir=${profile}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
const pending = new Map();
let socket;
let nextId = 0;
async function until(probe, name, timeout = 10_000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const result = await probe();
    if (result) return result;
    await delay(120);
  }
  throw new Error(`Timed out: ${name}`);
}
function cdp(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 6000);
    pending.set(id, (message) => {
      clearTimeout(timer);
      if (message.error) reject(new Error(`CDP command failed: ${method}`));
      else resolve(message.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
const evaluate = async (expression) => {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error('Browser evaluation failed');
  return result.result.value;
};
const visible = (text, timeout) => until(() => evaluate(`document.body?.innerText.includes(${JSON.stringify(text)})`), text, timeout);
const click = (text) => until(() => evaluate(`(() => {
  const item = [...document.querySelectorAll('button,a')].find(item => (item.textContent.trim() === ${JSON.stringify(text)} || item.getAttribute('aria-label') === ${JSON.stringify(text)}) && !item.disabled && item.getClientRects().length);
  if (item) item.click();
  return Boolean(item);
})()`), `click ${text}`);
async function assertMobileLayout(page) {
  const width = await evaluate('document.documentElement.scrollWidth');
  assert.ok(width <= 392, `${page} overflows the 390 px viewport (content width ${width})`);
}
async function checkExpandedGuides() {
  for (const [id, title, expected, formReq] of [
    ['birth-certificate-copy', 'Certified birth certificate copy', 'Stamped, self-addressed envelope', 'req-birth-b63'],
    ['driving-licence-new', 'First-time light-vehicle driving licence', 'NTMI Aptitude Medical Certificate', undefined],
  ]) {
    await cdp('Page.navigate', { url: `${base}/helper/${id}` });
    await visible(title);
    await visible(expected);
    await assertMobileLayout(`${title} helper`);
    if (formReq) {
      await cdp('Page.navigate', { url: `${base}/helper/${id}/doc/${formReq}?tab=fill` });
      await visible('AI-drafted guide.');
      await assertMobileLayout(`${title} form guide`);
    }
  }
  console.log('Chromium 390 px helpers verified: checklists, service-specific items and a drafted form guide.');
}

try {
  await until(async () => (await fetch(base + '/api/health').catch(() => undefined))?.ok, 'backend');
  const debug = await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => ''), 'Chromium debug port');
  const debugPort = debug.split(/\r?\n/)[0];
  const tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  if (process.env.CIVICREADY_GUIDES_ONLY === '1') {
    await checkExpandedGuides();
  } else {
    await cdp('Page.navigate', { url: base + '/assistant' });
    await visible('I need to get a passport. How do I do that?');
    await click('I need to get a passport. How do I do that?');
    await visible('Open the step-by-step helper', 34_000);
    const sourceHrefs = await evaluate(`[...document.querySelectorAll('a[href*="immigration.gov.lk"]')].map(a => a.href)`);
    assert.ok(sourceHrefs.length > 0 && sourceHrefs.every((href) => new URL(href).hostname === 'www.immigration.gov.lk'));
    await assertMobileLayout('Assistant');
    await click('Open the step-by-step helper');
    await visible('First-time ordinary passport');
    await assertMobileLayout('Helper');
    await cdp('Page.navigate', { url: `${base}/helper/passport-new/doc/req-passport-form?tab=fill` });
    await visible('Normal or one-day service', 20_000);
    await assertMobileLayout('K35A guide');
    await cdp('Page.navigate', { url: `${base}/helper/passport-new/ready` });
    await visible("You're ready for the office");
    await assertMobileLayout('Ready');
    const print = await cdp('Page.printToPDF', { printBackground: true });
    assert.equal(Buffer.from(print.data, 'base64').subarray(0, 5).toString(), '%PDF-');
    await cdp('Page.navigate', { url: `${base}/my` });
    await visible('My documents');
    await assertMobileLayout('My documents');
    console.log('Chromium 390 px passport journey verified: assistant with sources, helper, K35A guide, Ready with PDF print, My documents.');
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Browser smoke failed.');
  process.exitCode = 1;
} finally {
  socket?.close();
  chrome.kill();
  backend.kill();
}
