import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const frontendPort = process.env.PORT ?? '5173';
const apiPort = process.env.API_PORT ?? '3001';
const vite = spawn(process.execPath, [resolve('node_modules/vite/bin/vite.js'), '--host', 'localhost', '--port', frontendPort], { stdio: 'inherit' });
const api = spawn(process.execPath, [resolve('node_modules/tsx/dist/cli.mjs'), 'server/index.ts'], {
  stdio: 'inherit',
  env: { ...process.env, API_PORT: apiPort }
});

function stop(signal = 'SIGTERM') {
  if (vite.exitCode === null) vite.kill(signal);
  if (api.exitCode === null) api.kill(signal);
}

vite.on('exit', code => {
  if (code !== null) process.exitCode = code;
  stop();
});
api.on('exit', code => {
  if (code !== null) process.exitCode = code;
  stop();
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(signal));
