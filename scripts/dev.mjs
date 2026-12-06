import { spawn } from 'node:child_process';
import { build } from 'esbuild';
import { createServer, loadEnv } from 'vite';
import { setTimeout as delay } from 'node:timers/promises';

await build({ entryPoints: ['server/index.ts'], bundle: true, platform: 'node', packages: 'external', format: 'esm', outfile: 'build/server.mjs' });
const overrides = loadEnv('development', process.cwd(), ['PORT', 'ENABLE_SYNTHETIC_ANALYSIS']);
const port = process.env.PORT ?? overrides.PORT ?? '3001';
const backend = spawn(process.execPath, ['build/server.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'development', ENABLE_SYNTHETIC_ANALYSIS: process.env.ENABLE_SYNTHETIC_ANALYSIS ?? overrides.ENABLE_SYNTHETIC_ANALYSIS ?? 'true' },
});
const frontend = await createServer({ server: { host: '127.0.0.1', port: 3000, strictPort: true } });
const stop = async () => {
  backend.kill();
  await frontend.close();
};
backend.once('exit', (code) => { process.exitCode = code ?? 1; void frontend.close(); });
process.once('SIGINT', () => { void stop().then(() => process.exit(0)); });
process.once('SIGTERM', () => { void stop().then(() => process.exit(0)); });
try {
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
