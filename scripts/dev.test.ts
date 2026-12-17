import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { startServices } from './dev.mjs';

class FakeChild extends EventEmitter {
  exitCode: number | null = null;
  kill = vi.fn(() => true);
}

class FakeProcess extends EventEmitter {
  exitCode: number | undefined;
}

function launch() {
  const children = [new FakeChild(), new FakeChild()];
  const spawnChild = vi.fn().mockReturnValueOnce(children[0]).mockReturnValueOnce(children[1]);
  const processHandle = new FakeProcess();
  startServices({ spawnChild, processHandle, executable: '/node', port: '4321' });
  return { children, spawnChild, processHandle };
}

describe('development process launcher', () => {
  it('starts the frontend and API child processes with configured port', () => {
    const { spawnChild } = launch();
    expect(spawnChild).toHaveBeenCalledTimes(2);
    expect(spawnChild).toHaveBeenNthCalledWith(1, '/node', ['node_modules/vite/bin/vite.js', '--host', '0.0.0.0', '--port', '4321'], { stdio: 'inherit' });
    expect(spawnChild).toHaveBeenNthCalledWith(2, '/node', ['node_modules/tsx/dist/cli.mjs', 'server/index.ts'], { stdio: 'inherit' });
  });

  it('stops the other service when a child fails to start', () => {
    const { children, processHandle } = launch();
    children[0].emit('error', new Error('spawn failed'));
    expect(processHandle.exitCode).toBe(1);
    expect(children[0].kill).not.toHaveBeenCalled();
    expect(children[1].kill).toHaveBeenCalledWith('SIGTERM');
  });

  it('stops the other service when a child exits early', () => {
    const { children, processHandle } = launch();
    children[0].emit('exit', 0);
    expect(processHandle.exitCode).toBe(1);
    expect(children[1].kill).toHaveBeenCalledWith('SIGTERM');
  });

  it('shuts down both children when interrupted by a signal', () => {
    const { children, processHandle } = launch();
    processHandle.emit('SIGTERM');
    expect(processHandle.exitCode).toBe(0);
    expect(children.map(child => child.kill)).toEqual([
      expect.objectContaining({ mock: expect.objectContaining({ calls: [['SIGTERM']] }) }),
      expect.objectContaining({ mock: expect.objectContaining({ calls: [['SIGTERM']] }) })
    ]);
  });
});
