/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Pieces of the e2e harness that more than one script needs: `scripts/e2e-stack.mjs` (profiles,
 * `e2e:up`, `e2e:down`) and `scripts/test-dev.mjs` (`npm run test:dev`). One home for the QA
 * defaults, the state file of the kept-alive stack and the environment a Playwright run gets.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const FRONTEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const IS_WIN = process.platform === 'win32';

/** Folder of the kept-alive stack: state file, runner log, server logs. Ignored by git. */
export const STATE_DIR = path.join(FRONTEND_ROOT, '.e2e-stack');

/**
 * The state file `e2e:up` writes once the stack is healthy and `e2e:down` deletes
 * (`{ backendUrl, frontendUrl, mercureUrl, database, startedAt, fixturePlugins, pids }`).
 * `SELFHELP_E2E_STATE_FILE` moves it; the mobile app's `test:dev` reads the same file.
 */
export const STATE_FILE = process.env.SELFHELP_E2E_STATE_FILE
    ? path.resolve(process.env.SELFHELP_E2E_STATE_FILE)
    : path.join(STATE_DIR, 'state.json');

export function envOr(key, def) {
    const v = process.env[key];
    return v === undefined || v === '' ? def : v;
}

export function boolEnv(key) {
    const v = (process.env[key] ?? '').toLowerCase();
    return v === '1' || v === 'true' || v === 'yes';
}

/**
 * Canonical QA values — MUST mirror the backend `QaFrontendGoldenFixture`
 * and `e2e/utils/env.ts`. Each is individually overridable via its env var.
 */
export const QA_DEFAULTS = {
    QA_LOGIN_KEYWORD: 'login',
    QA_USER_EMAIL: 'qa.user@selfhelp.test',
    QA_USER_PASSWORD: 'QaPassw0rd!2026',
    QA_FORM_PAGE_KEYWORD: 'qa-feedback',
    QA_FORM_FIELDS: '{"qa_message":"qa automated golden entry"}',
    QA_FORM_SUBMIT_LABEL: 'Save',
    // The seeded admin persona (QaBaselineFixture). Exporting it means the
    // admin-scoped a11y + visual checks actually RUN against the real admin UI
    // instead of skipping.
    QA_ADMIN_EMAIL: 'qa.admin@selfhelp.test',
    QA_ADMIN_PASSWORD: 'QaPassw0rd!2026',
};

/** QA + URL env the Playwright child needs (so the specs actually run). */
export function suiteEnv(baseUrl, backendUrl) {
    const env = { BASE_URL: baseUrl, NEXT_PUBLIC_API_URL: backendUrl };
    for (const [key, def] of Object.entries(QA_DEFAULTS)) env[key] = envOr(key, def);
    // A single-threaded `php -S` (Windows has no PHP_CLI_SERVER_WORKERS fork)
    // serialises the browser's concurrent requests, inflating E2E timings even
    // though the backend API is fast. Relax the perf BLOCK limit there (warns
    // still fire); CI's multi-worker server keeps the strict default.
    env.SELFHELP_E2E_PERF_HARD_MULTIPLIER = envOr('SELFHELP_E2E_PERF_HARD_MULTIPLIER', IS_WIN ? '3' : '1');
    return env;
}

/** The parsed state file, or `null` when it is missing or not valid JSON. */
export function readState() {
    try {
        return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch {
        return null;
    }
}

/**
 * Is `pid` still the process the stack started? `gone`: no such process. `foreign`: a process of that
 * number exists but started after the stack did (the number was reused), so it must never be killed.
 * `ours`: it started before `startedAt`. Used by `e2e:down` and by the "already running" check.
 */
export function processState(pid, startedAt) {
    if (!pid) return 'gone';
    let started = '';
    if (IS_WIN) {
        const result = spawnSync(
            'powershell',
            [
                '-NoProfile',
                '-NonInteractive',
                '-Command',
                `$p = Get-Process -Id ${Number(pid)} -ErrorAction SilentlyContinue; `
                + `if ($p) { $p.StartTime.ToUniversalTime().ToString('o') }`,
            ],
            { encoding: 'utf8', windowsHide: true },
        );
        started = (result.stdout ?? '').trim();
    } else {
        const result = spawnSync('ps', ['-o', 'lstart=', '-p', String(Number(pid))], { encoding: 'utf8' });
        started = (result.stdout ?? '').trim();
    }
    if (!started) return 'gone';
    const startedMs = Date.parse(started);
    const stackMs = Date.parse(startedAt ?? '');
    if (Number.isNaN(startedMs) || Number.isNaN(stackMs)) return 'ours';
    // Two seconds of slack for clock rounding.
    return startedMs > stackMs + 2000 ? 'foreign' : 'ours';
}
