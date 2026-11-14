import { describe, it, expect, vi } from 'vitest';
import net from 'node:net';
import { devBackend, isReachable, parseTargets, pickTarget } from './devBackend.js';

const A = 'http://10.221.82.246:8090';
const B = 'http://192.168.8.9:8090';
const quiet = () => ({ info: vi.fn(), warn: vi.fn() });

describe('devBackend', () => {
  it('reads a comma-separated list, trimming spaces and trailing slashes', () => {
    expect(parseTargets(` ${A}/ , ${B} ,, `)).toEqual([A, B]);
    expect(parseTargets('')).toEqual([]);
  });

  it('picks the first backend, in the listed order, that answers', async () => {
    expect(await pickTarget([A, B], async (t) => t === B)).toBe(B);
    expect(await pickTarget([A, B], async () => true)).toBe(A);
    expect(await pickTarget([A, B], async () => false)).toBeNull();
  });

  it('switches every route to the other backend when the one in use stops answering, and back when it returns', async () => {
    let up = new Set([A, B]);
    const log = quiet();
    const backend = devBackend(`${A},${B}`, { probe: async (t) => up.has(t), log });
    // One shared options object: every route follows the switch.
    expect(backend.proxy['/api']).toBe(backend.proxy['/uploads']);
    expect(backend.proxy['/swagger-ui']).toBe(backend.proxy['/api']);

    await backend.check('startup');
    expect(backend.current()).toBe(A);

    up = new Set([B]);
    await backend.check('a request failed');
    expect(backend.current()).toBe(B);
    expect(backend.proxy['/api'].target).toBe(B);
    expect(log.info).toHaveBeenLastCalledWith(expect.stringContaining(`using ${B} (was ${A})`));

    up = new Set([A, B]);
    await backend.check('scheduled check');
    expect(backend.current()).toBe(A);
  });

  it('keeps the last backend and warns once while none answers', async () => {
    const log = quiet();
    const backend = devBackend(`${A},${B}`, { probe: async () => false, log });
    await backend.check('startup');
    await backend.check('scheduled check');
    expect(backend.current()).toBe(A);
    expect(log.warn).toHaveBeenCalledTimes(1);
  });

  it('does nothing when no backend is listed', () => {
    expect(devBackend('').proxy).toBeUndefined();
  });

  it('tells a listening port from a closed one', async () => {
    const server = net.createServer().listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
    const { port } = server.address();
    expect(await isReachable(`http://127.0.0.1:${port}`)).toBe(true);
    await new Promise((r) => server.close(r));
    expect(await isReachable(`http://127.0.0.1:${port}`, 500)).toBe(false);
    expect(await isReachable('not a url')).toBe(false);
  });
});
