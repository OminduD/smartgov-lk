import { spawn } from 'node:child_process';
import { context } from 'esbuild';
import { createServer, loadEnv } from 'vite';
import { setTimeout as delay } from 'node:timers/promises';

const overrides = loadEnv('development', process.cwd(), ['PORT', 'ENABLE_SYNTHETIC_ANALYSIS']);
const port = process.env.PORT ?? overrides.PORT ?? '3001';
const devBundle = 'build/dev-server.mjs';
const serverBuild = await context({ entryPoints: ['server/index.ts'], bundle: true, platform: 'node', packages: 'external', format: 'esm', outfile: devBundle });
let backend;
let frontend;
let stopping = false;
const stop = async () => {
  stopping = true;
  backend?.kill();
  await Promise.all([serverBuild.dispose(), frontend?.close()]);
};
process.once('SIGINT', () => { void stop().then(() => process.exit(0)); });
process.once('SIGTERM', () => { void stop().then(() => process.exit(0)); });
try {
  await serverBuild.rebuild();
  await serverBuild.watch();
  backend = spawn(process.execPath, ['--watch', '--watch-preserve-output', devBundle], {
    stdio: 'inherit',
    env: { ...process.env, PORT: port, NODE_ENV: 'development', ENABLE_SYNTHETIC_ANALYSIS: process.env.ENABLE_SYNTHETIC_ANALYSIS ?? overrides.ENABLE_SYNTHETIC_ANALYSIS ?? 'true' },
  });
  backend.once('exit', (code) => {
    if (stopping) return;
    process.exitCode = code ?? 1;
    void stop();
  });
  frontend = await createServer({ server: { host: '127.0.0.1', port: 3000, strictPort: true } });
  let healthy = false;
  for (let attempt = 0; attempt < 40 && backend.exitCode === null; attempt++) {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(500) }).catch(() => undefined);
    if (response?.ok) {
      healthy = true;
      break;
    }
    await delay(125);
  }
  if (!healthy) throw new Error('CivicReady API did not become ready. Check the configured port.');
  await frontend.listen();
  frontend.printUrls();
} catch (error) {
  await stop();
  throw error;
}
