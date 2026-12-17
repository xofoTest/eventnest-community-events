import { spawn as spawnProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function startServices({
  spawnChild = spawnProcess,
  processHandle = process,
  executable = process.execPath,
  port = process.env.PORT ?? '5173'
} = {}) {
  const children = [];
  const completed = new Set();
  let stopping = false;

  function stop(exitCode = 0) {
    if (stopping) return;
    stopping = true;
    processHandle.exitCode = exitCode;
    for (const child of children) {
      if (!completed.has(child) && child.exitCode === null) child.kill('SIGTERM');
    }
  }

  processHandle.on('SIGINT', () => stop(0));
  processHandle.on('SIGTERM', () => stop(0));

  const services = [
    ['node_modules/vite/bin/vite.js', ['--host', '0.0.0.0', '--port', port]],
    ['node_modules/tsx/dist/cli.mjs', ['server/index.ts']]
  ];
  for (const [script, args] of services) {
    try {
      const child = spawnChild(executable, [script, ...args], { stdio: 'inherit' });
      children.push(child);
      child.on('error', () => {
        completed.add(child);
        stop(1);
      });
      child.on('exit', code => {
        completed.add(child);
        if (!stopping) stop(code === 0 ? 1 : code ?? 1);
      });
    } catch {
      stop(1);
      break;
    }
    if (stopping) break;
  }
}

function run() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  startServices();
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) run();
