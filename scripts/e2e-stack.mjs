#!/usr/bin/env node
/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * e2e-stack.mjs — one-command, reusable QA E2E harness.
 *
 * Owns the WHOLE stack lifecycle so a developer (and CI) runs a single
 * command with zero manual `export`s:
 *
 *   1. Locate the backend (SELFHELP_BACKEND_DIR or sibling ../sh-selfhelp_backend).
 *   2. `docker compose -f docker-compose.test.yml up -d --wait`   (MySQL+Redis+Mercure).
 *   3. Generate JWT test keys if missing (`lexik:jwt:generate-keypair --skip-if-exists`).
 *   4. `composer test:reset-db`  → seeds the canonical QA fixtures, incl. the
 *      `qa-feedback` form page (backend `QaFrontendGoldenFixture`).
 *   5. Start Symfony on 127.0.0.1:8000 (`php -S`, APP_ENV=test).
 *   6. `next build` + `next start` the frontend on 127.0.0.1:3000.
 *   7. Run Playwright for the chosen SUITE PROFILE.
 *   8. Tear down ONLY the processes this script started (Docker stays up for
 *      fast reruns unless SELFHELP_E2E_STOP_DOCKER=1), and take the fixture
 *      plugins it installed (golden, plugin) out of the backend tree again, so
 *      a backend suite that runs afterwards sees a core-only tree.
 *
 * Stack orchestration is intentionally separate from suite selection: this
 * file owns startup; a "profile" only chooses the Playwright target (and
 * whether a DB reset is required). Adding a new suite = add a Playwright
 * spec dir + one PROFILES entry + one `package.json` line — no new startup
 * recipe.
 *
 *   npm run test:golden  → node scripts/e2e-stack.mjs golden  → e2e/golden
 *   npm run test:a11y    → node scripts/e2e-stack.mjs a11y    → e2e/a11y
 *   npm run test:visual  → node scripts/e2e-stack.mjs visual  → e2e/visual
 *   npm run test:access  → node scripts/e2e-stack.mjs access  → e2e/access
 *
 * Override knobs (no script edits needed):
 *   SELFHELP_BACKEND_DIR          — backend repo path (default ../sh-selfhelp_backend).
 *   SELFHELP_E2E_EXTERNAL_STACK=1 — stack is already running; just run Playwright.
 *   SELFHELP_E2E_SKIP_DOCKER=1    — don't manage Docker (services already up).
 *   DATABASE_URL                  — the test database. Unset (a developer machine), the
 *                                   harness uses `ci_mysql` of the backend's
 *                                   docker-compose.migration.yml: MySQL 8.0 with a strict
 *                                   sql_mode, like CI's service container. A local server
 *                                   with an empty sql_mode accepts what CI refuses (F432).
 *   SELFHELP_E2E_SKIP_RESET=1     — don't reset the DB (keep current data).
 *   SELFHELP_E2E_SKIP_BUILD=1     — reuse the existing Next build (.next).
 *   SELFHELP_E2E_SKIP_PW_INSTALL=1— don't run `playwright install chromium`.
 *   SELFHELP_E2E_STOP_DOCKER=1    — `docker compose ... down` on exit.
 *   SELFHELP_E2E_SKIP_FIXTURE_PLUGINS=1 — don't install the test fixture plugins
 *                                   (backend tests/fixtures/plugins/*; golden, plugin).
 *   SELFHELP_E2E_KEEP_FIXTURE_PLUGINS=1 — leave the installed fixture plugins in the
 *                                   backend tree at exit (default: uninstall them).
 *   SELFHELP_E2E_BACKEND_HOST/PORT, SELFHELP_E2E_FRONTEND_HOST/PORT — ports.
 *   QA_USER_EMAIL / QA_USER_PASSWORD / QA_FORM_PAGE_KEYWORD / QA_FORM_FIELDS /
 *   QA_FORM_SUBMIT_LABEL / QA_LOGIN_KEYWORD — override individual QA values
 *   (defaults below mirror the backend QaFrontendGoldenFixture).
 *
 * Extra args after the profile flow straight to Playwright, e.g.:
 *   node scripts/e2e-stack.mjs visual --update-snapshots
 *
 * Exit code is Playwright's (0 = pass), after cleanup.
 */

import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { fixtureInstallDatabaseUrl } from './e2e-fixture-database-url.mjs';

const requireFromHere = createRequire(import.meta.url);

const FRONTEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IS_WIN = process.platform === 'win32';

/**
 * The local test database when DATABASE_URL is not set: `ci_mysql` of the backend's
 * docker-compose.migration.yml (MySQL 8.0, strict sql_mode, port 3320, in memory), the
 * same server `concepts/tools/ci-env.py` uses. Symfony appends `_test` (doctrine
 * `dbname_suffix`), so the walk runs in `selfhelp_e2e_test`.
 */
const CI_LIKE_DATABASE_URL = 'mysql://root:root@127.0.0.1:3320/selfhelp_e2e?serverVersion=8.0&charset=utf8mb4';

/** A database URL without its credentials, for the log. */
function redactUrl(url) {
    return url.replace(/\/\/[^@/]*@/, '//***@');
}

// Router for the PHP built-in server: bridges the process env (APP_ENV, …) into
// `$_SERVER` so Symfony boots the `test` env. `php -S` does NOT do this on its
// own (only the CLI/console SAPI does), so a plain `php -S` would boot `dev`.
const PHP_SERVER_ROUTER = path.join(FRONTEND_ROOT, 'scripts', 'php-server-router.php');

/**
 * Canonical QA values — MUST mirror the backend `QaFrontendGoldenFixture`
 * and `e2e/utils/env.ts`. Each is individually overridable via its env var.
 */
const QA_DEFAULTS = {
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

/**
 * Suite profiles. `dir` is the Playwright target; `resetDb` decides whether
 * this suite needs a fresh, deterministic DB. Future suites (admin, plugin,
 * …) plug in here without touching the orchestration below.
 */
const PROFILES = {
    // One worker on Windows: its single-threaded `php -S` backend answers one request at a time, so the
    // default of about nine parallel workers makes sign-ins, saves and live notices time out (F325), and a
    // failing test of a serial group hides the rest. Elsewhere (`PHP_CLI_SERVER_WORKERS`, CI's one worker)
    // Playwright's own default applies. `-- --workers=N` still wins.
    golden: { dir: 'e2e/golden', resetDb: true, workers: IS_WIN ? 1 : undefined },
    a11y: { dir: 'e2e/a11y', resetDb: true },
    visual: { dir: 'e2e/visual', resetDb: true },
    admin: { dir: 'e2e/admin', resetDb: true },
    plugin: { dir: 'e2e/plugins', resetDb: true },
    // Least-privilege walk: restricted QA personas (backend QaBaselineFixture)
    // sign in and open every admin screen from the menu (F239).
    // One worker: every test signs in and walks the whole admin, and the
    // single-threaded `php -S` backend of a Windows machine fails the sign-ins
    // of parallel workers.
    access: { dir: 'e2e/access', resetDb: true, workers: 1 },
};

const children = [];
/** Fixture plugins this run installed into the backend tree: `{ script, backendDir, env }`. */
const installedFixtures = [];
let cleanedUp = false;

function log(msg) {
    process.stdout.write(`\n\u001b[36m▶ [e2e-stack] ${msg}\u001b[0m\n`);
}
function warn(msg) {
    process.stdout.write(`\u001b[33m! [e2e-stack] ${msg}\u001b[0m\n`);
}
function fail(msg) {
    process.stderr.write(`\u001b[31m✖ [e2e-stack] ${msg}\u001b[0m\n`);
}

function envOr(key, def) {
    const v = process.env[key];
    return v === undefined || v === '' ? def : v;
}
function boolEnv(key) {
    const v = (process.env[key] ?? '').toLowerCase();
    return v === '1' || v === 'true' || v === 'yes';
}

/**
 * Playwright via `node …/cli.js` (not `npx` + `shell: true`). On Windows, `shell: true`
 * re-parses the argument list so `--grep "live sync"` splits into two args (F268).
 */
function spawnPlaywright(args, opts = {}) {
    const cli = requireFromHere.resolve('@playwright/test/cli');
    return spawn(process.execPath, [cli, ...args], {
        cwd: opts.cwd ?? FRONTEND_ROOT,
        env: { ...process.env, ...opts.env },
        stdio: opts.stdio ?? 'inherit',
        shell: false,
        windowsHide: true,
    });
}

function spawnPlaywrightSync(args, opts = {}) {
    const cli = requireFromHere.resolve('@playwright/test/cli');
    return spawnSync(process.execPath, [cli, ...args], {
        cwd: opts.cwd ?? FRONTEND_ROOT,
        env: { ...process.env, ...opts.env },
        encoding: opts.encoding ?? 'utf8',
        shell: false,
        windowsHide: true,
    });
}

/** Run a command to completion, inheriting stdio. Rejects on non-zero exit. */
function run(cmd, args, opts = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(cmd, args, {
            cwd: opts.cwd ?? FRONTEND_ROOT,
            env: { ...process.env, ...opts.env },
            stdio: 'inherit',
            // npm/docker/php need the shell on Windows; Playwright never goes through here (F268).
            shell: IS_WIN,
        });
        child.on('error', reject);
        child.on('close', (code) =>
            code === 0
                ? resolve()
                : reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`)),
        );
    });
}

/** Put `next-env.d.ts` back after `next build` rewrites the typed-routes import (F274). */
function restoreNextEnvDts() {
    const result = spawnSync('git', ['checkout', '--', 'next-env.d.ts'], {
        cwd: FRONTEND_ROOT,
        encoding: 'utf8',
        shell: false,
        windowsHide: true,
    });
    if (result.status !== 0) {
        warn(`Could not restore next-env.d.ts: ${result.stderr || result.stdout || result.status}`);
    }
}

/** Like {@link run} but never rejects — used for best-effort/idempotent steps. */
async function runSoft(cmd, args, opts = {}) {
    try {
        await run(cmd, args, opts);
        return true;
    } catch (err) {
        warn(`${cmd} ${args.join(' ')} failed: ${err.message}`);
        return false;
    }
}

/** Spawn a long-running server, streaming its output (prefixed) + to a log file. */
function spawnServer(label, cmd, args, opts = {}) {
    const logStream = fs.createWriteStream(opts.logFile, { flags: 'a' });
    const child = spawn(cmd, args, {
        cwd: opts.cwd ?? FRONTEND_ROOT,
        env: { ...process.env, ...opts.env },
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: IS_WIN,
        // POSIX: own process group so we can kill the whole tree on cleanup.
        detached: !IS_WIN,
    });
    const pipe = (stream) => {
        stream.on('data', (chunk) => {
            logStream.write(chunk);
            process.stdout.write(`\u001b[90m[${label}]\u001b[0m ${chunk}`);
        });
    };
    pipe(child.stdout);
    pipe(child.stderr);
    child.on('error', (err) => fail(`[${label}] ${err.message}`));
    children.push(child);
    return child;
}

/** Kill a process and its children, cross-platform. */
function killTree(pid) {
    if (!pid) return;
    if (IS_WIN) {
        spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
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

/**
 * A fixture plugin is installed into the real backend tree (generated bundle list, lock file,
 * plugin-composer packages, built artifacts) and into the test database. Resetting the database
 * does not touch those generated files, so a plugin left behind makes the next backend run
 * (PHPUnit, the migration round trips: `doctrine:schema:validate`) see a mapping whose table the
 * fresh database lacks. Take every fixture this run installed out again (the fixture script also
 * rebuilds the `test` container and pools). Keep them with SELFHELP_E2E_KEEP_FIXTURE_PLUGINS=1.
 */
async function removeFixturePlugins() {
    if (installedFixtures.length === 0) return;
    if (boolEnv('SELFHELP_E2E_KEEP_FIXTURE_PLUGINS')) {
        warn('SELFHELP_E2E_KEEP_FIXTURE_PLUGINS=1 — fixture plugins stay installed in the backend tree.');
        return;
    }
    for (const { script, backendDir, env } of installedFixtures.splice(0).reverse()) {
        log(`Removing fixture plugin (${path.basename(path.dirname(path.dirname(script)))}) from the backend tree…`);
        await runSoft('node', [script, '--backend', backendDir, '--uninstall'], {
            cwd: path.dirname(script),
            env,
        });
    }
}

async function cleanup(stopDocker, backendDir) {
    if (cleanedUp) return;
    cleanedUp = true;
    if (backendDir) {
        try {
            fs.rmSync(path.join(backendDir, 'var', 'e2e-real-hub.flag'), { force: true });
        } catch {
            /* best-effort */
        }
    }
    if (children.length) log('Stopping processes started by this run…');
    for (const child of children.reverse()) killTree(child.pid);
    // The servers are down: nothing uses the plugin any more.
    await removeFixturePlugins();
    if (stopDocker && backendDir) {
        await runSoft('docker', ['compose', '-f', 'docker-compose.test.yml', 'down'], {
            cwd: backendDir,
        });
    }
}

/** Poll a URL until it responds below `okBelow`, or time out. */
/**
 * Refuse to start when another process already listens on the port. `waitForHttp` only checks that
 * something answers, so a developer's `next dev` on 3000 (or a backend on 8000) would silently take the
 * place of the stack under test: the walk then ran against the dev backend and failed with events 400s.
 */
async function assertPortFree(host, port, label) {
    await new Promise((resolve, reject) => {
        const probe = net.createServer();
        probe.once('error', (err) => {
            reject(new Error(
                `${label} port ${host}:${port} is already in use (${err.code}). Stop the process listening there `
                + `or choose another port (SELFHELP_E2E_${label.toUpperCase()}_PORT).`,
            ));
        });
        probe.listen(Number(port), host, () => probe.close(resolve));
    });
}

async function waitForHttp(url, { label, timeoutMs = 120_000, intervalMs = 1500, okBelow = 400 }) {
    const deadline = Date.now() + timeoutMs;
    let lastErr = 'no response';
    while (Date.now() < deadline) {
        try {
            const res = await fetch(url, { redirect: 'manual' });
            if (res.status < okBelow) return;
            lastErr = `status ${res.status}`;
        } catch (err) {
            lastErr = err.message;
        }
        await sleep(intervalMs);
    }
    throw new Error(`Timed out waiting for ${label} at ${url} (${lastErr})`);
}

function resolveBackendDir() {
    const fromEnv = process.env.SELFHELP_BACKEND_DIR;
    const candidate = fromEnv
        ? path.resolve(fromEnv)
        : path.resolve(FRONTEND_ROOT, '..', 'sh-selfhelp_backend');
    if (!fs.existsSync(path.join(candidate, 'composer.json'))) {
        throw new Error(
            `Backend not found at ${candidate}. Set SELFHELP_BACKEND_DIR to the sh-selfhelp_backend repo path.`,
        );
    }
    return candidate;
}

/** QA + URL env the Playwright child needs (so the golden spec actually runs). */
function suiteEnv(baseUrl, backendUrl) {
    const env = { BASE_URL: baseUrl, NEXT_PUBLIC_API_URL: backendUrl };
    for (const [key, def] of Object.entries(QA_DEFAULTS)) env[key] = envOr(key, def);
    // A single-threaded `php -S` (Windows has no PHP_CLI_SERVER_WORKERS fork)
    // serialises the browser's concurrent requests, inflating E2E timings even
    // though the backend API is fast. Relax the perf BLOCK limit there (warns
    // still fire); CI's multi-worker server keeps the strict default.
    env.SELFHELP_E2E_PERF_HARD_MULTIPLIER = envOr('SELFHELP_E2E_PERF_HARD_MULTIPLIER', IS_WIN ? '3' : '1');
    return env;
}

/**
 * Warm both layers before the timed suite so the first golden login reflects
 * steady state, not one-time cold start (opcache fill, Doctrine metadata, JWT
 * signing, Redis, Next SSR + BFF). Best-effort: never throws.
 */
async function warmupStack(baseUrl, backendUrl) {
    log('Warming up the stack (auth + page render + form submit) before the timed suite…');
    const email = envOr('QA_USER_EMAIL', QA_DEFAULTS.QA_USER_EMAIL);
    const password = envOr('QA_USER_PASSWORD', QA_DEFAULTS.QA_USER_PASSWORD);
    const loginKeyword = envOr('QA_LOGIN_KEYWORD', QA_DEFAULTS.QA_LOGIN_KEYWORD);
    const formKeyword = envOr('QA_FORM_PAGE_KEYWORD', QA_DEFAULTS.QA_FORM_PAGE_KEYWORD);

    let formData = { qa_message: 'qa-warmup' };
    try {
        const parsed = JSON.parse(envOr('QA_FORM_FIELDS', QA_DEFAULTS.QA_FORM_FIELDS));
        if (parsed && typeof parsed === 'object') formData = parsed;
    } catch {
        /* keep default */
    }

    const tryFetch = async (url, init) => {
        try {
            const res = await fetch(url, init);
            const json = await res.clone().json().catch(() => null);
            await res.arrayBuffer().catch(() => undefined); // drain the body
            return { res, json };
        } catch {
            return { res: null, json: null };
        }
    };

    // Two rounds: round 1 fills opcache/container + creates the form's data
    // path, round 2 confirms steady state — so the FIRST timed login AND form
    // submit reflect warm performance, not one-time cold start.
    for (let round = 0; round < 2; round++) {
        let token = '';
        const login = await tryFetch(`${backendUrl}/cms-api/v1/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });
        if (login.res && login.res.ok) token = login.json?.data?.access_token ?? '';
        const auth = token ? { Authorization: `Bearer ${token}` } : {};

        await tryFetch(`${backendUrl}/cms-api/v1/pages/by-keyword/${loginKeyword}`, { headers: auth });
        const formPage = await tryFetch(`${backendUrl}/cms-api/v1/pages/by-keyword/${formKeyword}`, {
            headers: auth,
        });
        await tryFetch(`${baseUrl}/`);
        await tryFetch(`${baseUrl}/${loginKeyword}`);
        await tryFetch(`${baseUrl}/${formKeyword}`);
        await tryFetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        // Warm the form-submit path (data save + cache) so the first real
        // submit is not cold. Uses the form section id from the page payload.
        const pageNode = formPage.json?.data?.page;
        const pageId = pageNode?.id;
        const sectionId = pageNode?.sections?.[0]?.id;
        if (token && pageId && sectionId) {
            await tryFetch(`${backendUrl}/cms-api/v1/forms/submit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...auth },
                body: JSON.stringify({ page_id: pageId, section_id: sectionId, form_data: formData }),
            });
        }
    }
}

/**
 * Visual baselines are git-ignored + platform-specific (CI regenerates the
 * authoritative Linux set). To keep `npm run test:visual` green out of the box
 * we seed any MISSING baseline first, create-only:
 *
 *   - A fresh checkout (no baselines) → all are seeded.
 *   - A partial set (e.g. after a new visual target is added) → only the new
 *     ones are seeded; the rest are still compared.
 *   - A complete set → fast-path skip; the run is a pure regression check.
 *
 * `--update-snapshots=missing` writes ONLY baselines that don't exist yet and
 * still compares the existing ones, so it can never overwrite a baseline and
 * hide a real regression. The timed run that follows is the authoritative
 * regression check.
 */
async function ensureVisualBaselines(baseUrl, backendUrl, extraArgs) {
    if (extraArgs.some((a) => a.startsWith('--update-snapshots'))) return;

    const snapDir = path.join(FRONTEND_ROOT, 'e2e', 'visual', 'visual.spec.ts-snapshots');
    const pngCount = fs.existsSync(snapDir)
        ? fs.readdirSync(snapDir).filter((f) => f.endsWith('.png')).length
        : 0;

    // Cheap, no-browser count of visual test cases (one test == one screenshot
    // == one baseline png per platform) so we can tell a complete baseline set
    // from a fresh or partial one without hard-coding snapshot names.
    const list = spawnPlaywrightSync(['test', 'e2e/visual', '--list'], {
        cwd: FRONTEND_ROOT,
        env: suiteEnv(baseUrl, backendUrl),
    });
    const matched = `${list.stdout ?? ''}${list.stderr ?? ''}`.match(/Total:\s+(\d+)\s+test/);
    const expected = matched ? Number(matched[1]) : 0;

    if (expected > 0 && pngCount >= expected) return; // complete → regression check only

    log('Seeding missing visual baselines (create-only) before the check…');
    await new Promise((resolve) => {
        const child = spawnPlaywright(['test', 'e2e/visual', '--update-snapshots=missing'], {
            cwd: FRONTEND_ROOT,
            env: suiteEnv(baseUrl, backendUrl),
        });
        child.on('error', () => resolve());
        child.on('close', () => resolve());
    });
}

async function main() {
    const [profileName, ...extraPlaywrightArgs] = process.argv.slice(2);
    const profile = PROFILES[profileName];
    if (!profile) {
        fail(
            `Unknown or missing suite profile "${profileName ?? ''}". ` +
                `Valid profiles: ${Object.keys(PROFILES).join(', ')}.`,
        );
        process.exit(2);
    }

    const externalStack = boolEnv('SELFHELP_E2E_EXTERNAL_STACK');
    const stopDocker = boolEnv('SELFHELP_E2E_STOP_DOCKER');

    const backendHost = envOr('SELFHELP_E2E_BACKEND_HOST', '127.0.0.1');
    const backendPort = envOr('SELFHELP_E2E_BACKEND_PORT', '8000');
    const frontendHost = envOr('SELFHELP_E2E_FRONTEND_HOST', '127.0.0.1');
    const frontendPort = envOr('SELFHELP_E2E_FRONTEND_PORT', '3000');
    const backendUrl = `http://${backendHost}:${backendPort}`;
    const baseUrl = `http://${frontendHost}:${frontendPort}`;

    let backendDir = null;

    // Wire signal handlers so Ctrl-C cleans up the child processes too.
    for (const sig of ['SIGINT', 'SIGTERM']) {
        process.on(sig, () => {
            cleanup(stopDocker, backendDir).finally(() => process.exit(sig === 'SIGINT' ? 130 : 143));
        });
    }

    let playwrightCode = 1;
    try {
        if (externalStack) {
            log(`SELFHELP_E2E_EXTERNAL_STACK=1 — using the already-running stack at ${baseUrl}.`);
        } else {
            await assertPortFree(backendHost, backendPort, 'backend');
            await assertPortFree(frontendHost, frontendPort, 'frontend');
            backendDir = resolveBackendDir();
            log(`Backend: ${backendDir}`);
            const backendEnv = {
                APP_ENV: 'test',
                SELFHELP_PUBLIC_DIR: path.join(backendDir, 'public'),
                // The backend's test container records Mercure updates in memory; this makes it
                // also send them to the test hub, so open pages receive live-sync notices.
                SELFHELP_E2E_REAL_HUB: '1',
                // Let the built-in server handle the login/home page's parallel
                // API calls concurrently (POSIX fork only — ignored on Windows).
                ...(IS_WIN ? {} : { PHP_CLI_SERVER_WORKERS: '4' }),
                // CI sets DATABASE_URL to its MySQL 8.0 service. Locally the same strict
                // server is used instead of whatever `.env.test.local` names (F432).
                ...(process.env.DATABASE_URL ? {} : { DATABASE_URL: CI_LIKE_DATABASE_URL }),
            };

            if (!boolEnv('SELFHELP_E2E_SKIP_DOCKER')) {
                log('Starting test services (docker compose -f docker-compose.test.yml up -d --wait)…');
                await run('docker', ['compose', '-f', 'docker-compose.test.yml', 'up', '-d', '--wait'], {
                    cwd: backendDir,
                });
            }

            if (!process.env.DATABASE_URL && !boolEnv('SELFHELP_E2E_SKIP_DOCKER')) {
                log('Starting the CI-like MySQL 8.0 (docker compose -f docker-compose.migration.yml up -d --wait ci_mysql)…');
                await run('docker', ['compose', '-f', 'docker-compose.migration.yml', 'up', '-d', '--wait', 'ci_mysql'], {
                    cwd: backendDir,
                });
            }
            log(`Test database: ${redactUrl(backendEnv.DATABASE_URL ?? process.env.DATABASE_URL ?? '(backend env files)')}`);

            log('Ensuring JWT test keys exist…');
            await runSoft(
                'php',
                ['bin/console', 'lexik:jwt:generate-keypair', '--skip-if-exists', '--no-interaction'],
                { cwd: backendDir, env: backendEnv },
            );

            if (profile.resetDb && !boolEnv('SELFHELP_E2E_SKIP_RESET')) {
                log('Resetting + seeding the QA test database (composer test:reset-db)…');
                await run('composer', ['test:reset-db'], { cwd: backendDir, env: backendEnv });
            }

            // Optional: install test-only fixture plugins from
            // tests/fixtures/plugins/*/scripts/install-qa-fixture.mjs before
            // php -S boots (so selfhelp_plugin_bundles.php is loaded). Skip with
            // SELFHELP_E2E_SKIP_FIXTURE_PLUGINS=1. Path case must match git
            // (`fixtures`, not `Fixtures`) so Linux CI finds the scripts.
            const fixturePluginsRoot = path.join(backendDir, 'tests', 'fixtures', 'plugins');
            if (
                (profileName === 'golden' || profileName === 'plugin')
                && !boolEnv('SELFHELP_E2E_SKIP_FIXTURE_PLUGINS')
                && fs.existsSync(fixturePluginsRoot)
            ) {
                const suiteDatabaseUrl =
                    backendEnv.DATABASE_URL ?? process.env.DATABASE_URL ?? CI_LIKE_DATABASE_URL;
                const fixtureEnv = {
                    ...backendEnv,
                    // Final test schema name (APP_ENV=dev install has no dbname_suffix).
                    SELFHELP_QA_LIVE_DATABASE_URL: fixtureInstallDatabaseUrl(suiteDatabaseUrl),
                };
                log(
                    `Fixture plugin database: ${redactUrl(fixtureEnv.SELFHELP_QA_LIVE_DATABASE_URL)} ` +
                        `(suite DATABASE_URL ${redactUrl(suiteDatabaseUrl)} + doctrine test suffix)`,
                );
                for (const entry of fs.readdirSync(fixturePluginsRoot, { withFileTypes: true })) {
                    if (!entry.isDirectory()) {
                        continue;
                    }
                    const installScript = path.join(
                        fixturePluginsRoot,
                        entry.name,
                        'scripts',
                        'install-qa-fixture.mjs',
                    );
                    if (!fs.existsSync(installScript)) {
                        continue;
                    }
                    log(`Installing fixture plugin from tests/fixtures/plugins/${entry.name}…`);
                    // Recorded before the install: a half-finished install is removed at teardown too.
                    installedFixtures.push({ script: installScript, backendDir, env: fixtureEnv });
                    await run('node', [installScript, '--backend', backendDir], {
                        cwd: path.dirname(installScript),
                        env: fixtureEnv,
                    });
                }
                // Fixture installers typically use APP_ENV=dev (unsigned reviewed
                // plugins). Ensure the APP_ENV=test Redis pool and filesystem
                // cache are rebuilt so ApiRouteLoader + plugin bundles are in
                // the dumped matcher/container before php -S boots.
                log('Clearing Symfony test cache after fixture plugin install…');
                await runSoft('php', ['bin/console', 'cache:pool:clear', 'cache.app', '--no-debug'], {
                    cwd: backendDir,
                    env: backendEnv,
                });
                await runSoft('php', ['bin/console', 'cache:clear', '--no-warmup', '--no-debug'], {
                    cwd: backendDir,
                    env: backendEnv,
                });
            }

            // Precompile the Symfony test container so the FIRST HTTP request
            // does not pay the one-time container-compile cost (which would
            // blow the login perf budget on the very first golden login).
            log('Warming the Symfony test container (cache:warmup)…');
            await runSoft('php', ['bin/console', 'cache:warmup'], { cwd: backendDir, env: backendEnv });

            // Windows `php -S` often drops SELFHELP_E2E_REAL_HUB from the request
            // environment; MercureTestRecorder also watches this flag file.
            const realHubFlag = path.join(backendDir, 'var', 'e2e-real-hub.flag');
            fs.mkdirSync(path.dirname(realHubFlag), { recursive: true });
            fs.writeFileSync(realHubFlag, '1\n');

            log(`Starting Symfony backend at ${backendUrl} (php -S + harness router, APP_ENV=test)…`);
            spawnServer(
                'backend',
                'php',
                [
                    // The built-in server uses the CLI SAPI, where opcache is OFF
                    // by default → every request re-parses all PHP (≈2s/login).
                    // Enable opcache so steady-state timings reflect reality and
                    // the login perf budget holds.
                    '-d',
                    'opcache.enable=1',
                    '-d',
                    'opcache.enable_cli=1',
                    '-d',
                    'opcache.validate_timestamps=0',
                    '-S',
                    `${backendHost}:${backendPort}`,
                    '-t',
                    'public',
                    PHP_SERVER_ROUTER,
                ],
                {
                    cwd: backendDir,
                    env: backendEnv,
                    logFile: path.join(FRONTEND_ROOT, 'e2e-stack.backend.log'),
                },
            );
            await waitForHttp(`${backendUrl}/cms-api/v1/health`, { label: 'backend health' });
            log('Backend is healthy.');

            if (!fs.existsSync(path.join(FRONTEND_ROOT, 'node_modules'))) {
                log('Installing frontend dependencies (npm ci)…');
                await run('npm', ['ci'], { cwd: FRONTEND_ROOT });
            }

            if (!boolEnv('SELFHELP_E2E_SKIP_PW_INSTALL')) {
                log('Ensuring the Playwright Chromium browser is installed…');
                await runSoft('npx', ['playwright', 'install', 'chromium'], { cwd: FRONTEND_ROOT });
            }

            if (!boolEnv('SELFHELP_E2E_SKIP_BUILD')) {
                log('Building the frontend (next build)…');
                await run('npm', ['run', 'build'], {
                    cwd: FRONTEND_ROOT,
                    env: { NEXT_PUBLIC_API_URL: backendUrl },
                });
                restoreNextEnvDts();
            }

            log(`Starting Next.js frontend at ${baseUrl} (next start)…`);
            spawnServer('frontend', 'npm', ['run', 'start', '--', '-H', frontendHost, '-p', frontendPort], {
                cwd: FRONTEND_ROOT,
                env: {
                    // Server-side BFF proxy target (runtime) + asset base URL.
                    SYMFONY_INTERNAL_URL: backendUrl,
                    NEXT_PUBLIC_API_URL: backendUrl,
                    PORT: frontendPort,
                },
                logFile: path.join(FRONTEND_ROOT, 'e2e-stack.frontend.log'),
            });
            await waitForHttp(baseUrl, { label: 'frontend' });
            log('Frontend is up.');

            await warmupStack(baseUrl, backendUrl);
        }

        if (profileName === 'visual') {
            await ensureVisualBaselines(baseUrl, backendUrl, extraPlaywrightArgs);
        }

        log(`Running Playwright suite "${profileName}" (${profile.dir})…`);
        playwrightCode = await new Promise((resolve) => {
            const workerArgs =
                profile.workers && !extraPlaywrightArgs.some((arg) => arg.startsWith('--workers'))
                    ? [`--workers=${profile.workers}`]
                    : [];
            const child = spawnPlaywright(
                ['test', profile.dir, ...workerArgs, ...extraPlaywrightArgs],
                {
                    cwd: FRONTEND_ROOT,
                    env: suiteEnv(baseUrl, backendUrl),
                },
            );
            child.on('error', (err) => {
                fail(err.message);
                resolve(1);
            });
            child.on('close', (code) => resolve(code ?? 1));
        });
    } catch (err) {
        fail(err.message);
        playwrightCode = 1;
    } finally {
        await cleanup(stopDocker, backendDir);
    }

    process.exit(playwrightCode);
}

main().catch((err) => {
    fail(err.message);
    cleanup(boolEnv('SELFHELP_E2E_STOP_DOCKER'), null).finally(() => process.exit(1));
});
