import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './app';
import { getConfig } from './config';

try {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const config = getConfig();
  const development = process.env.NODE_ENV !== 'production';
  const app = createApp(config, undefined, development ? undefined : resolve('dist'));
  const server = app.listen(config.PORT, development ? '127.0.0.1' : '0.0.0.0', () => {
    console.log(`CivicReady API listening on port ${config.PORT}`);
  }).on('error', () => {
    console.error('CivicReady API could not bind its port.');
    process.exitCode = 1;
  });
  server.requestTimeout = 45_000;
  server.headersTimeout = 10_000;
} catch {
  console.error('CivicReady server configuration could not be loaded. Check .env and the documented variable formats.');
  process.exitCode = 1;
}
