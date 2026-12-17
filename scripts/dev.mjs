import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

const node = process.execPath;
const children = [
  spawn(node, ['node_modules/vite/bin/vite.js', '--host', '0.0.0.0', '--port', process.env.PORT ?? '5173'], { stdio: 'inherit' }),
  spawn(node, ['node_modules/tsx/dist/cli.mjs', 'server/index.ts'], { stdio: 'inherit' })
];
let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  process.exitCode = exitCode;
}

for (const child of children) {
  child.on('error', () => stop(1));
  child.on('exit', code => stop(code ?? 1));
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
