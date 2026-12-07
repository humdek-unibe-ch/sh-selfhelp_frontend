/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    fixtureRemainders,
    holdPort,
    holdPortWithin,
    isPortFree,
    killTree,
    listenerPid,
    otherStacksAlive,
    registerStack,
    stopRecordedStack,
    syncBackendSnapshot,
    waitPortFree,
} from '../../../scripts/e2e-stack-lifecycle.mjs';
import { processState } from '../../../scripts/e2e-stack-shared.mjs';

const HOST = '127.0.0.1';
const cleanups: Array<() => void | Promise<void>> = [];

// These tests start real processes and ask the OS about them (PowerShell on Windows); the full suite runs
// them beside hundreds of other tests, so the default 5 s is too tight.
vi.setConfig({ testTimeout: 60_000 });

afterEach(async () => {
    for (const fn of cleanups.splice(0).reverse()) await fn();
});

function tmpDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-lifecycle-'));
    cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
    return dir;
}

/** A free port number (bound and released again). */
async function freePort(): Promise<number> {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.listen(0, HOST, () => {
            const { port } = server.address() as net.AddressInfo;
            server.close(() => resolve(port));
        });
    });
}

describe('port mutex', () => {
    it('gives the port to exactly one of several simultaneous holders', async () => {
        const port = await freePort();
        const results = await Promise.all(Array.from({ length: 8 }, () => holdPort(HOST, port)));
        const winners = results.filter(Boolean) as net.Server[];
        cleanups.push(() => Promise.all(winners.map((s) => new Promise<void>((r) => s.close(() => r())))).then(() => undefined));
        expect(winners).toHaveLength(1);
    });

    it('is released when the holder ends, and holdPortWithin then gets it', async () => {
        const port = await freePort();
        const first = (await holdPort(HOST, port)) as net.Server;
        expect(await isPortFree(HOST, port)).toBe(false);
        expect(await holdPort(HOST, port)).toBeNull();
        setTimeout(() => first.close(), 300);
        const second = await holdPortWithin(HOST, port, 5000, 50);
        expect(second).not.toBeNull();
        await new Promise<void>((r) => second!.close(() => r()));
        expect(await isPortFree(HOST, port)).toBe(true);
    });

    it('times out when the holder stays', async () => {
        const port = await freePort();
        const held = (await holdPort(HOST, port)) as net.Server;
        cleanups.push(() => new Promise<void>((r) => held.close(() => r())));
        expect(await holdPortWithin(HOST, port, 300, 50)).toBeNull();
    });
});

describe('stack registry', () => {
    it('lists the records of other kinds whose process runs and drops dead ones', () => {
        const dir = tmpDir();
        const undoProfile = registerStack(dir, 'profile', 111);
        registerStack(dir, 'quick', 222);
        const stateOf = (pid: number) => (pid === 111 ? 'ours' : 'gone');
        expect(otherStacksAlive(dir, 'quick', stateOf).map((r: { pid: number }) => r.pid)).toEqual([111]);
        expect(fs.readdirSync(dir)).toEqual(['profile.111.json']);
        undoProfile();
        expect(otherStacksAlive(dir, 'quick', stateOf)).toEqual([]);
    });

    it('does not list its own kind', () => {
        const dir = tmpDir();
        registerStack(dir, 'quick', 5);
        expect(otherStacksAlive(dir, 'quick', () => 'ours')).toEqual([]);
        expect(otherStacksAlive(dir, 'profile', () => 'ours')).toHaveLength(1);
    });
});

describe('stopRecordedStack', () => {
    it('reports a process that does not stop, and keeps going with the others', async () => {
        const killed: number[] = [];
        const info = { pids: { runner: 1, backend: 2, frontend: 3 }, startedAt: '2026-01-01T00:00:00Z' };
        const result = await stopRecordedStack(info, {
            // The backend ignores the kill; the others end.
            stateOf: (pid?: number) => (!pid ? 'gone' : pid === 2 || !killed.includes(pid) ? 'ours' : 'gone'),
            kill: (pid: number) => {
                killed.push(pid);
            },
            exitWaitMs: 200,
            portWaitMs: 50,
        });
        expect(killed).toEqual([1, 2, 3]);
        expect(result.stopped).toEqual(['runner', 'frontend']);
        expect(result.problems).toHaveLength(1);
        expect(result.problems[0]).toContain('backend (pid 2)');
    });

    it('reports a port that is still in use after the processes ended', async () => {
        const info = {
            pids: { backend: 2 },
            startedAt: '2026-01-01T00:00:00Z',
            backendUrl: 'http://127.0.0.1:8100',
            frontendUrl: 'http://127.0.0.1:3100',
        };
        const result = await stopRecordedStack(info, {
            stateOf: () => 'gone',
            portFree: async (_host: string, port: string) => port !== '8100',
            holder: () => 'php.exe: php -S 127.0.0.1:8100',
        });
        expect(result.problems).toEqual(['port 127.0.0.1:8100 (backend) is still in use by php.exe: php -S 127.0.0.1:8100']);
    });

    it('stops the process that holds a port even when the launcher process is already gone', async () => {
        const port = await freePort();
        const child: ChildProcess = spawn(
            process.execPath,
            ['-e', `require('net').createServer().listen(${port}, '${HOST}'); setInterval(() => {}, 1000)`],
            { stdio: 'ignore', windowsHide: true },
        );
        cleanups.push(() => killTree(child.pid));
        await waitUntil(async () => !(await isPortFree(HOST, port)));
        expect(listenerPid(port)).toBe(child.pid);
        const info = {
            // the wrapper (backend) is gone; the server that holds the port is recorded as backendServer
            pids: { backend: 999999, backendServer: listenerPid(port) as number },
            startedAt: new Date(Date.now() + 60_000).toISOString(),
            backendUrl: `http://${HOST}:${port}`,
        };
        const result = await stopRecordedStack(info, { stateOf: (pid: number, at: string) => (pid === 999999 ? 'gone' : processState(pid, at)), portWaitMs: 10_000 });
        expect(result.problems).toEqual([]);
        expect(result.stopped).toEqual(['backendServer']);
        expect(await waitPortFree(HOST, port, 2000)).toBe(true);
    });

    it('never touches a process whose number was reused', async () => {
        const killed: number[] = [];
        const warnings: string[] = [];
        const result = await stopRecordedStack(
            { pids: { backend: 9 }, startedAt: '2026-01-01T00:00:00Z' },
            { stateOf: () => 'foreign', kill: (pid: number) => killed.push(pid), onWarn: (m: string) => warnings.push(m) },
        );
        expect(killed).toEqual([]);
        expect(result.problems).toEqual([]);
        expect(warnings[0]).toContain('not touched');
    });

    it('stops a real disposable process and frees its port', async () => {
        const port = await freePort();
        const child: ChildProcess = spawn(
            process.execPath,
            ['-e', `require('net').createServer().listen(${port}, '${HOST}'); setInterval(() => {}, 1000)`],
            { stdio: 'ignore', windowsHide: true },
        );
        cleanups.push(() => killTree(child.pid));
        await waitUntil(async () => !(await isPortFree(HOST, port)));
        const info = {
            pids: { backend: child.pid as number },
            startedAt: new Date(Date.now() + 60_000).toISOString(),
            backendUrl: `http://${HOST}:${port}`,
        };
        const result = await stopRecordedStack(info, { portWaitMs: 10_000 });
        expect(result.problems).toEqual([]);
        expect(result.stopped).toEqual(['backend']);
        expect(await waitPortFree(HOST, port, 2000)).toBe(true);
    });
});

describe('fixtureRemainders', () => {
    it('names the plugins the lock file still lists', () => {
        const dir = tmpDir();
        fs.writeFileSync(path.join(dir, 'selfhelp.plugins.lock.json'), '{"plugins":{"qa-live":{}}}');
        expect(fixtureRemainders(dir, ['qa-live', 'other'])).toEqual(['qa-live']);
        expect(fixtureRemainders(dir, [])).toEqual([]);
        expect(fixtureRemainders(path.join(dir, 'missing'), ['qa-live'])).toEqual([]);
    });
});

describe('syncBackendSnapshot', () => {
    it('copies the code, leaves out var and plugin state, and drops what an earlier stack left', () => {
        const root = tmpDir();
        const source = path.join(root, 'checkout');
        const dest = path.join(root, 'copy');
        fs.mkdirSync(path.join(source, 'src'), { recursive: true });
        fs.mkdirSync(path.join(source, 'var', 'cache'), { recursive: true });
        fs.mkdirSync(path.join(source, 'config'), { recursive: true });
        fs.writeFileSync(path.join(source, 'composer.json'), '{}');
        fs.writeFileSync(path.join(source, 'src', 'a.php'), '<?php');
        fs.writeFileSync(path.join(source, 'var', 'cache', 'x'), 'x');
        fs.writeFileSync(path.join(source, 'config', 'selfhelp_plugin_bundles.php'), '<?php return [];');
        fs.writeFileSync(path.join(source, 'selfhelp.plugins.lock.json'), '{"qa-live":1}');

        // An earlier stack left plugin state and a changed file in the copy.
        fs.mkdirSync(path.join(dest, 'config'), { recursive: true });
        fs.writeFileSync(path.join(dest, 'config', 'selfhelp_plugin_bundles.php'), 'old');
        fs.writeFileSync(path.join(dest, 'selfhelp.plugins.lock.json'), 'old');

        syncBackendSnapshot(source, dest);
        expect(fs.readFileSync(path.join(dest, 'src', 'a.php'), 'utf8')).toBe('<?php');
        expect(fs.existsSync(path.join(dest, 'composer.json'))).toBe(true);
        expect(fs.existsSync(path.join(dest, 'var', 'cache'))).toBe(false);
        expect(fs.existsSync(path.join(dest, 'config', 'selfhelp_plugin_bundles.php'))).toBe(false);
        expect(fs.existsSync(path.join(dest, 'selfhelp.plugins.lock.json'))).toBe(false);
        expect(fs.existsSync(path.join(dest, 'var'))).toBe(true);
        // The checkout is untouched.
        expect(fs.existsSync(path.join(source, 'var', 'cache', 'x'))).toBe(true);
        expect(fs.existsSync(path.join(source, 'selfhelp.plugins.lock.json'))).toBe(true);
    });

    it('refuses a copy inside the checkout', () => {
        const root = tmpDir();
        expect(() => syncBackendSnapshot(root, path.join(root, 'inner'))).toThrow(/outside/);
    });
});

async function waitUntil(check: () => Promise<boolean>, timeoutMs = 10_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (!(await check())) {
        if (Date.now() > deadline) throw new Error('condition not reached');
        await new Promise((r) => setTimeout(r, 100));
    }
}
