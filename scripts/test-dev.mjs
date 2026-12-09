#!/usr/bin/env node
/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * `npm run test:dev -- <spec files or --grep ...>`: run those Playwright specs against the kept-alive QA
 * stack (`npm run e2e:up`), Chromium only. It starts nothing, resets nothing and stops nothing: the base
 * URL comes from the stack's state file. Run-unique `qa_` data and the pictures helper (`SELFHELP_E2E_SHOTS`)
 * are described in `docs/developer/e2e-profiles.md`.
 *
 *   npm run test:dev -- e2e/auth/authenticated-redirects.spec.ts
 *   SELFHELP_E2E_SHOTS=<folder> npm run test:dev -- e2e/auth/authenticated-redirects.spec.ts
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import process from 'node:process';
import { FRONTEND_ROOT, IS_WIN, processState, readState, suiteEnv } from './e2e-stack-shared.mjs';

const requireFromHere = createRequire(import.meta.url);

const args = process.argv.slice(2);

const state = readState();
if (!state?.frontendUrl || !state?.backendUrl) {
    process.stderr.write('test:dev needs the kept-alive QA stack: start the QA stack: `npm run e2e:up`\n');
    process.exit(1);
}
const alive = Object.values(state.pids ?? {}).some((pid) => pid && processState(pid, state.startedAt) === 'ours');
if (!alive) {
    process.stderr.write(
        'The state file of the QA stack is stale (its processes are gone): `npm run e2e:down`, then start the QA stack: `npm run e2e:up`\n',
    );
    process.exit(1);
}
if (args.length === 0) {
    process.stderr.write(
        'test:dev runs the specs you name against the QA stack: `npm run test:dev -- <spec files>` (or `-- --grep "<title>"`).\n',
    );
    process.exit(2);
}

// One worker on Windows, like the golden profile: its single-threaded `php -S` backend answers one request at a time.
const workerArgs = IS_WIN && !args.some((arg) => arg.startsWith('--workers')) ? ['--workers=1'] : [];
const cli = requireFromHere.resolve('@playwright/test/cli');
const child = spawn(process.execPath, [cli, 'test', '--project=chromium', ...workerArgs, ...args], {
    cwd: FRONTEND_ROOT,
    env: { ...process.env, ...suiteEnv(state.frontendUrl, state.backendUrl) },
    stdio: 'inherit',
    shell: false,
    windowsHide: true,
});
child.on('error', (err) => {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
});
child.on('close', (code) => process.exit(code ?? 1));
