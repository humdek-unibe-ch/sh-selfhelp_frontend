/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Ownership and shutdown pieces of the e2e harness (`scripts/e2e-stack.mjs`), kept apart so they can be
 * tested with disposable processes and folders (`src/config/__tests__/e2e-stack-lifecycle.test.ts`):
 *
 * - **Port mutex.** `holdPort` binds a loopback port and holds it for as long as the process lives. The
 *   operating system gives exactly one process the port and frees it when that process ends, however it
 *   ends, so there is no stale lock file and no race between two starters (`e2e:up` runs, docker bring-up).
 * - **Stack registry.** Every running stack (a profile run, the kept-alive stack) writes a small file
 *   naming its kind and process, so one stack can tell whether another one still needs the shared Docker
 *   services before it stops them.
 * - **Stop.** `stopRecordedStack` ends the processes a state file names (only those, and not a process
 *   that has taken over a number the stack used to have), waits until their ports are free and reports
 *   what did not stop, instead of claiming success.
 * - **Backend snapshot.** `syncBackendSnapshot` copies the backend checkout (without anything a running
 *   stack or a fixture plugin changes) so the kept-alive stack owns its own backend tree, its own Symfony
 *   cache and its own plugin files; the profile runs keep using the checkout, as CI does.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { IS_WIN, processState } from './e2e-stack-shared.mjs';

/** Try to bind `host:port`. Resolves with the listening server (keep it referenced to keep the port) or `null` when the port is taken. */
export function holdPort(host, port) {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.once('error', () => resolve(null));
        server.listen(Number(port), host, () => resolve(server));
    });
}

/** {@link holdPort}, retried until `waitMs` has passed. */
export async function holdPortWithin(host, port, waitMs, intervalMs = 250) {
    const deadline = Date.now() + waitMs;
    for (;;) {
        const server = await holdPort(host, port);
        if (server) return server;
        if (Date.now() >= deadline) return null;
        await sleep(intervalMs);
    }
}

/** Is `host:port` free right now? */
export async function isPortFree(host, port) {
    const server = await holdPort(host, port);
    if (!server) return false;
    await new Promise((resolve) => server.close(() => resolve()));
    return true;
}

/** Wait until nothing listens on `host:port` any more (a killed server frees its port a moment later). */
export async function waitPortFree(host, port, timeoutMs = 20_000) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
        if (await isPortFree(host, port)) return true;
        if (Date.now() >= deadline) return false;
        await sleep(500);
    }
}

/**
 * The process that listens on `port` (loopback), or `null`. A server started through a shell wrapper
 * (`npm run dev`, `cmd /c`) is not the process the launcher knows: this finds the one that holds the port.
 */
export function listenerPid(port) {
    const number = Number(port);
    if (!number) return null;
    if (IS_WIN) {
        const result = spawnSync(
            'powershell',
            [
                '-NoProfile',
                '-NonInteractive',
                '-Command',
                `(Get-NetTCPConnection -State Listen -LocalPort ${number} -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess`,
            ],
            { encoding: 'utf8', windowsHide: true },
        );
        const pid = Number((result.stdout ?? '').trim());
        return Number.isInteger(pid) && pid > 0 ? pid : null;
    }
    const result = spawnSync('lsof', ['-ti', `tcp:${number}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
    const pid = Number((result.stdout ?? '').split('\n')[0]?.trim());
    return Number.isInteger(pid) && pid > 0 ? pid : null;
}

/** A short description of a process (name and command line), for a message that names who holds a port. */
export function describePid(pid) {
    if (!pid) return '';
    let text = '';
    if (IS_WIN) {
        const result = spawnSync(
            'powershell',
            [
                '-NoProfile',
                '-NonInteractive',
                '-Command',
                `$p = Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}" -ErrorAction SilentlyContinue; if ($p) { "$($p.Name): $($p.CommandLine)" }`,
            ],
            { encoding: 'utf8', windowsHide: true },
        );
        text = (result.stdout ?? '').trim();
    } else {
        text = (spawnSync('ps', ['-o', 'command=', '-p', String(Number(pid))], { encoding: 'utf8' }).stdout ?? '').trim();
    }
    return text.length > 200 ? `${text.slice(0, 200)}…` : text;
}

/** Kill a process and its children, cross-platform. */
export function killTree(pid) {
    if (!pid) return;
    if (IS_WIN) {
        spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
        return;
    }
    try {
        process.kill(-pid, 'SIGTERM');
    } catch {
        try {
            process.kill(pid, 'SIGTERM');
        } catch {
            /* already gone */
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Stack registry
// ---------------------------------------------------------------------------------------------

/** Record that this process runs a stack of `kind` (`profile`, `quick`). Returns a function that removes the record. */
export function registerStack(dir, kind, pid = process.pid) {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${kind}.${pid}.json`);
    fs.writeFileSync(file, `${JSON.stringify({ kind, pid, at: new Date().toISOString() })}\n`);
    return () => fs.rmSync(file, { force: true });
}

/** The records of stacks other than `selfKind` whose process is still running (records of dead processes are dropped). */
export function otherStacksAlive(dir, selfKind, stateOf = processState) {
    let names;
    try {
        names = fs.readdirSync(dir);
    } catch {
        return [];
    }
    const alive = [];
    for (const name of names) {
        const file = path.join(dir, name);
        let record;
        try {
            record = JSON.parse(fs.readFileSync(file, 'utf8'));
        } catch {
            continue;
        }
        if (stateOf(record.pid, record.at) !== 'ours') {
            fs.rmSync(file, { force: true });
            continue;
        }
        if (record.kind !== selfKind) alive.push(record);
    }
    return alive;
}

// ---------------------------------------------------------------------------------------------
// Stop
// ---------------------------------------------------------------------------------------------

/** Poll until `pid` is no longer the stack's process, or `timeoutMs` passes. */
async function waitGone(pid, at, stateOf, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
        if (stateOf(pid, at) !== 'ours') return true;
        if (Date.now() >= deadline) return false;
        await sleep(200);
    }
}

/**
 * End the processes a state (or runner) file names, runner first so it does not react to its servers going
 * away, then check that they are gone and that their ports are free. Never reports success it did not see.
 *
 * @param {{ pids?: Record<string, number>, recordedAt?: string, startedAt?: string, backendUrl?: string, frontendUrl?: string }} info
 * @param {{ stateOf?: Function, kill?: Function, portFree?: Function, holder?: Function, onLog?: Function, onWarn?: Function, exitWaitMs?: number, portWaitMs?: number }} [deps]
 * @returns {Promise<{ stopped: string[], problems: string[] }>}
 */
export async function stopRecordedStack(info, deps = {}) {
    const stateOf = deps.stateOf ?? processState;
    const kill = deps.kill ?? killTree;
    const portFree = deps.portFree ?? waitPortFree;
    const onLog = deps.onLog ?? (() => undefined);
    const onWarn = deps.onWarn ?? (() => undefined);
    const exitWaitMs = deps.exitWaitMs ?? 10_000;
    const portWaitMs = deps.portWaitMs ?? 20_000;
    const at = info.recordedAt ?? info.startedAt;
    const stopped = [];
    const problems = [];

    // `backendServer` and `frontendServer` are the processes that hold the ports (found once the servers
    // answered): the launcher's own process is only a shell wrapper on Windows and can be gone before they are.
    for (const name of ['runner', 'backend', 'frontend', 'backendServer', 'frontendServer']) {
        const pid = info.pids?.[name];
        const state = stateOf(pid, at);
        if (state === 'ours') {
            onLog(`Stopping the stack's ${name} (pid ${pid}).`);
            kill(pid);
            if (await waitGone(pid, at, stateOf, exitWaitMs)) stopped.push(name);
            else problems.push(`the stack's ${name} (pid ${pid}) is still running after it was told to stop`);
        } else if (state === 'foreign') {
            onWarn(`Process ${pid} (the stack's ${name}) is gone and its number is used by another process; not touched.`);
        }
    }

    for (const key of ['backendUrl', 'frontendUrl']) {
        let url;
        try {
            url = new URL(info[key] ?? '');
        } catch {
            continue; // no address recorded (a start that failed early): nothing to wait for
        }
        if (!(await portFree(url.hostname, url.port, portWaitMs))) {
            const holder = deps.holder?.(url.port) ?? describePid(listenerPid(url.port));
            problems.push(
                `port ${url.hostname}:${url.port} (${key.replace('Url', '')}) is still in use`
                + (holder ? ` by ${holder}` : ''),
            );
        }
    }
    return { stopped, problems };
}

/** The fixture plugin ids that the lock file of `backendDir` still lists. */
export function fixtureRemainders(backendDir, ids) {
    if (!ids?.length) return [];
    let lock = '';
    try {
        lock = fs.readFileSync(path.join(backendDir, 'selfhelp.plugins.lock.json'), 'utf8');
    } catch {
        return [];
    }
    return ids.filter((id) => lock.includes(`"${id}"`));
}

// ---------------------------------------------------------------------------------------------
// Backend snapshot
// ---------------------------------------------------------------------------------------------

/** Folders the snapshot never takes: history, caches and logs, build output, uploads, plugin artifacts. */
const SNAPSHOT_EXCLUDED_DIRS = ['var', '.git', 'node_modules', 'build', '.phpunit.cache', '.idea', '.vscode', '.cursor', '.github', 'plugin-artifacts', 'uploads'];
/** Files a plugin install writes into the checkout: the snapshot starts without them. */
const SNAPSHOT_PLUGIN_FILES = ['config/selfhelp_plugin_bundles.php', 'selfhelp.plugins.lock.json', 'selfhelp.plugins.lock.json.bak', 'selfhelp.plugins.lock.json.tmp'];

/**
 * Delete a folder, retrying while something still holds a file in it (`EBUSY`, `EPERM`, `ENOTEMPTY`): a
 * process the stack started and that has not ended yet (a console command of a runner that crashed, a server
 * Windows has not released). Gives up with the last error after `timeoutMs`.
 */
function removeWithRetry(target, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
        try {
            fs.rmSync(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
            return;
        } catch (err) {
            if (!['EBUSY', 'EPERM', 'ENOTEMPTY'].includes(err.code) || Date.now() >= deadline) throw err;
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
        }
    }
}

function isInside(child, parent) {
    const rel = path.relative(parent, child);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Copy the backend checkout `source` into `dest` for a stack that must not share anything mutable with the
 * checkout: no `var` (cache, logs, uploads), no plugin install state, no `.git`. Local env files stay, so the
 * stack boots as the checkout does. Windows uses `robocopy` (the first copy takes about a minute, later ones
 * only what changed); elsewhere `rsync` or a plain recursive copy.
 */
export function syncBackendSnapshot(source, dest) {
    const from = path.resolve(source);
    const to = path.resolve(dest);
    if (isInside(to, from) || isInside(from, to)) {
        throw new Error(`The backend snapshot ${to} must be outside the backend checkout ${from} (and the other way round).`);
    }
    fs.mkdirSync(to, { recursive: true });

    const pluginNames = SNAPSHOT_PLUGIN_FILES.map((file) => path.basename(file));
    if (IS_WIN) {
        // robocopy exit codes below 8 mean success (1 = files copied, 2 = extra files removed, ...).
        const result = spawnSync(
            'robocopy',
            [from, to, '/MIR', '/MT:16', '/R:1', '/W:1', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/XD', ...SNAPSHOT_EXCLUDED_DIRS, '/XF', ...pluginNames, '.phpunit.result.cache'],
            { stdio: 'ignore', windowsHide: true },
        );
        if ((result.status ?? 99) >= 8) throw new Error(`robocopy into ${to} failed with exit code ${result.status}`);
    } else {
        const rsync = spawnSync(
            'rsync',
            ['-a', '--delete', ...SNAPSHOT_EXCLUDED_DIRS.flatMap((dir) => ['--exclude', `/${dir}`, '--exclude', `${dir}/`]), ...pluginNames.flatMap((name) => ['--exclude', name]), `${from}/`, `${to}/`],
            { stdio: 'ignore' },
        );
        if (rsync.error || rsync.status !== 0) {
            fs.cpSync(from, to, {
                recursive: true,
                force: true,
                filter: (src) => {
                    const rel = path.relative(from, src);
                    const parts = rel.split(path.sep);
                    return !parts.some((part) => SNAPSHOT_EXCLUDED_DIRS.includes(part)) && !pluginNames.includes(path.basename(src));
                },
            });
        }
    }

    // What a copy does not purge (excluded names): drop what an earlier stack left behind.
    for (const rel of SNAPSHOT_PLUGIN_FILES) fs.rmSync(path.join(to, rel), { force: true });
    for (const rel of ['var', 'public/plugin-artifacts', 'public/uploads']) {
        removeWithRetry(path.join(to, rel), 120_000);
    }
    fs.mkdirSync(path.join(to, 'var'), { recursive: true });
    return to;
}
