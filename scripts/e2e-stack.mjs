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
 * The kept-alive QA stack (a worker's quick proof, `docs/developer/e2e-profiles.md`):
 *
 *   npm run e2e:up        → node scripts/e2e-stack.mjs up    → the same stack, no Playwright, `next dev`
 *                           on 3100 and the backend on 8100, left running; writes `.e2e-stack/state.json`.
 *                           It owns its own schema, backend copy, Redis database and Mercure topic prefix,
 *                           so a profile run (`test:golden`, …) can run beside it, started before or after.
 *                           One runner holds a loopback port as a mutex: simultaneous starts end with one
 *                           stack, and "ready" is only reported for a stack whose servers answer.
 *                           `-- --with-fixture-plugins` installs the backend's fixture plugins;
 *                           `-- --reset` restarts a running stack with a fresh database.
 *   npm run e2e:down      → node scripts/e2e-stack.mjs down  → stops what `e2e:up` started (only that),
 *                           takes the fixture plugins out again, deletes the state file. It exits 1 and
 *                           keeps the recorded state when a process or port did not stop.
 *   npm run test:dev -- <spec files>  → scripts/test-dev.mjs → Playwright on those specs against it.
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
 *   SELFHELP_E2E_BACKEND_HOST/PORT, SELFHELP_E2E_FRONTEND_HOST/PORT — ports (profiles:
 *                                   8000/3000; `e2e:up`: 8100/3100).
 *   SELFHELP_E2E_STATE_FILE       — where `e2e:up` writes its state file (default `.e2e-stack/state.json`).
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
import path from 'node:path';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fixtureInstallDatabaseUrl } from './e2e-fixture-database-url.mjs';
import {
    FRONTEND_ROOT,
    IS_WIN,
    QA_DEFAULTS,
    STATE_DIR,
    STATE_FILE,
    boolEnv,
    envOr,
    processState,
    readState,
    suiteEnv,
} from './e2e-stack-shared.mjs';
import {
    describePid,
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
} from './e2e-stack-lifecycle.mjs';

const requireFromHere = createRequire(import.meta.url);

/**
 * The local test database when DATABASE_URL is not set: `ci_mysql` of the backend's
 * docker-compose.migration.yml (MySQL 8.0, strict sql_mode, port 3320, in memory), the
 * same server `concepts/tools/ci-env.py` uses. Symfony appends `_test` (doctrine
 * `dbname_suffix`), so the walk runs in `selfhelp_e2e_test`.
 */
const CI_LIKE_DATABASE_URL = 'mysql://root:root@127.0.0.1:3320/selfhelp_e2e?serverVersion=8.0&charset=utf8mb4';

/**
 * Every stack owns its own mutable resources, so a profile run and the kept-alive stack run side by side and
 * starting or stopping one never touches the other (decided 2026-12-07). The profile runs (the PR gate) keep
 * the backend checkout and the Redis database of the backend's env files and use their own schema; the
 * kept-alive stack keeps the schema it always had and gets its own backend copy, Redis database and Mercure
 * topic prefix. With `DATABASE_URL` set (CI) the profile uses that URL, as before.
 */
const PROFILE_DATABASE_URL = 'mysql://root:root@127.0.0.1:3320/selfhelp_e2e_gate?serverVersion=8.0&charset=utf8mb4';
const QUICK_DATABASE_URL = CI_LIKE_DATABASE_URL;
/** Database index on the test Redis (docker-compose.test.yml, host port 6380); the integration shards use 1 to 4. */
const QUICK_REDIS_URL = envOr('SELFHELP_E2E_QUICK_REDIS_URL', 'redis://127.0.0.1:6380/5');
const QUICK_TOPIC_PREFIX = envOr('SELFHELP_E2E_QUICK_TOPIC_PREFIX', 'https://selfhelp.app/e2e-quick');
/** The folder of the kept-alive stack's own backend copy (outside every repository). */
const QUICK_BACKEND_DIR = envOr(
    'SELFHELP_E2E_QUICK_BACKEND_DIR',
    path.join(path.dirname(FRONTEND_ROOT), '.e2e-quick', 'backend'),
);
/** Loopback ports used as mutexes: one runner of the kept-alive stack at a time; one Docker bring-up at a time. */
const RUNNER_LOCK_PORT = envOr('SELFHELP_E2E_LOCK_PORT', '3199');
const DOCKER_LOCK_PORT = envOr('SELFHELP_E2E_DOCKER_LOCK_PORT', '3198');
const LOCK_HOST = '127.0.0.1';
/** Records of the stacks that are running (kind and process), so one stack knows whether another needs Docker. */
const REGISTRY_DIR = path.join(STATE_DIR, 'stacks');

/** A database URL without its credentials, for the log. */
function redactUrl(url) {
    return url.replace(/\/\/[^@/]*@/, '//***@');
}

// Router for the PHP built-in server: bridges the process env (APP_ENV, …) into
// `$_SERVER` so Symfony boots the `test` env. `php -S` does NOT do this on its
// own (only the CLI/console SAPI does), so a plain `php -S` would boot `dev`.
const PHP_SERVER_ROUTER = path.join(FRONTEND_ROOT, 'scripts', 'php-server-router.php');

/** Ports of the kept-alive stack (`e2e:up`): beside the profiles' 8000 and 3000. */
const UP_DEFAULT_BACKEND_PORT = '8100';
const UP_DEFAULT_FRONTEND_PORT = '3100';

/**
 * The Mercure hub of `docker-compose.test.yml` (host port 3002). The stack's backend reaches it through its
 * own env files; the state file only tells the people and specs which hub that is.
 */
const TEST_MERCURE_URL = 'http://127.0.0.1:3002/.well-known/mercure';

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
/** Processes that hold the ports of this run's servers (see `bringUpStack`), stopped with `children`. */
const serverPids = [];
/** Fixture plugins this run installed into the backend tree: `{ script, backendDir, env }`. */
const installedFixtures = [];
let cleanedUp = false;
/** The backend checkout of the stack this process started (set once it is found), for the signal handlers. */
let activeBackendDir = null;

function log(msg) {
    process.stdout.write(`\n\u001b[36m▶ [e2e-stack] ${msg}\u001b[0m\n`);
}
function warn(msg) {
    process.stdout.write(`\u001b[33m! [e2e-stack] ${msg}\u001b[0m\n`);
}
function fail(msg) {
    process.stderr.write(`\u001b[31m✖ [e2e-stack] ${msg}\u001b[0m\n`);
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

/**
 * `next dev` writes route types to `.next/dev/types`, and `tsconfig.json` includes that folder, so `next build`
 * and `npm run tsc` read them. A dev server stopped while it writes one leaves a half-written file and the
 * next build fails with "Failed to type check". The folder is regenerated on every `next dev` start; drop it
 * when the dev server is stopped and before a new one starts.
 */
function removeNextDevTypes() {
    try {
        fs.rmSync(path.join(FRONTEND_ROOT, '.next', 'dev', 'types'), { recursive: true, force: true, maxRetries: 5 });
    } catch (err) {
        warn(`Could not delete .next/dev/types: ${err.message}`);
    }
}

/**
 * A profile's `next build` must not read the route types a running `next dev` (the kept-alive stack, same
 * checkout) is writing to `.next/dev/types`. Next 16 filters that folder out of the build's type check, but on
 * Windows the filter compares a backslash path with TypeScript's forward-slash file names and never matches, so
 * a half-written `routes.d.ts` fails the build. Build with a copy of `tsconfig.json` that excludes `.next/dev`
 * (`next.config.mjs` reads `SELFHELP_E2E_TSCONFIG`). The copy sits next to `tsconfig.json` so its relative paths
 * stay the same; it is ignored by git. Returns the file name, or undefined when the copy cannot be made.
 */
const E2E_BUILD_TSCONFIG = 'tsconfig.e2e-build.json';
function writeBuildTsconfig() {
    try {
        const config = JSON.parse(fs.readFileSync(path.join(FRONTEND_ROOT, 'tsconfig.json'), 'utf8'));
        config.exclude = [...new Set([...(config.exclude ?? []), '.next/dev'])];
        fs.writeFileSync(path.join(FRONTEND_ROOT, E2E_BUILD_TSCONFIG), `${JSON.stringify(config, null, 2)}\n`);
        return E2E_BUILD_TSCONFIG;
    } catch (err) {
        warn(`Could not write ${E2E_BUILD_TSCONFIG}; the build reads tsconfig.json: ${err.message}`);
        return undefined;
    }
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
        shell: opts.shell ?? IS_WIN,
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

/**
 * A fixture plugin is installed into the real backend tree (generated bundle list, lock file,
 * plugin-composer packages, built artifacts) and into the test database. Resetting the database
 * does not touch those generated files, so a plugin left behind makes the next backend run
 * (PHPUnit, the migration round trips: `doctrine:schema:validate`) see a mapping whose table the
 * fresh database lacks. Take every fixture this run installed out again (the fixture script also
 * rebuilds the `test` container and pools). Keep them with SELFHELP_E2E_KEEP_FIXTURE_PLUGINS=1.
 */
async function removeFixturePlugins() {
    if (installedFixtures.length === 0) return [];
    if (boolEnv('SELFHELP_E2E_KEEP_FIXTURE_PLUGINS')) {
        warn('SELFHELP_E2E_KEEP_FIXTURE_PLUGINS=1 — fixture plugins stay installed in the backend tree.');
        installedFixtures.length = 0;
        return [];
    }
    const backendDir = installedFixtures[0].backendDir;
    const backendEnv = installedFixtures[0].env;
    const ids = installedFixtures.map(({ script }) => path.basename(path.dirname(path.dirname(script))));
    // F543: the `test` container compiled while the plugin was installed still lists its services. Booting
    // it after the plugin is gone fails with `Class "…QaLiveJobHandler" does not exist`, in the uninstall's
    // own cache rebuild and in the next backend run. `cache:clear` boots that container too, so the folder
    // goes first; the rebuilds that follow compile a fresh container from the bundle list as it is then.
    removeBackendTestCacheDir(backendDir, { alsoDev: true });
    for (const { script, backendDir: dir, env } of installedFixtures.splice(0).reverse()) {
        log(`Removing fixture plugin (${path.basename(path.dirname(path.dirname(script)))}) from the backend tree…`);
        await runSoft('node', [script, '--backend', dir, '--uninstall'], {
            cwd: path.dirname(script),
            env,
        });
    }
    // The uninstall compiled a `dev` container that still lists the plugin: drop it so the next dev boot is clean.
    removeBackendTestCacheDir(backendDir, { alsoDev: true });
    await clearBackendTestCache(backendDir, backendEnv);
    // The uninstall exits 1 after it has succeeded (N2), so its exit code proves nothing: read the lock file.
    const remaining = fixtureRemainders(backendDir, ids);
    if (remaining.length) warn(`Fixture plugin(s) still listed in selfhelp.plugins.lock.json: ${remaining.join(', ')}.`);
    return remaining;
}

/**
 * Delete the compiled containers and the filesystem cache pools of the backend (they are rebuilt on the next
 * boot): `test` always, and `dev` too when asked. The fixture installer runs install and uninstall under
 * APP_ENV=dev, so a `dev` container compiled while the plugin was installed breaks the uninstall the same way.
 */
function removeBackendTestCacheDir(backendDir, { alsoDev = false } = {}) {
    for (const name of alsoDev ? ['test', 'dev'] : ['test']) {
        try {
            fs.rmSync(path.join(backendDir, 'var', 'cache', name), { recursive: true, force: true, maxRetries: 5 });
        } catch (err) {
            warn(`Could not delete var/cache/${name}: ${err.message}`);
        }
    }
}

/**
 * Leave the backend's `test` cache valid for the next backend run (`cache:clear --env=test --no-debug`, F543).
 * When the console cannot boot, the folder is removed instead, which is what the command would end up doing.
 */
async function clearBackendTestCache(backendDir, backendEnv) {
    log('Clearing the backend test cache (php bin/console cache:clear --env=test --no-debug)…');
    const cleared = await runSoft('php', ['bin/console', 'cache:clear', '--env=test', '--no-debug'], {
        cwd: backendDir,
        env: { ...backendEnv, APP_ENV: 'test', APP_DEBUG: '0' },
    });
    if (!cleared) removeBackendTestCacheDir(backendDir);
}

/** The kind of stack this process runs (`profile` or `quick`), for the registry of running stacks. */
let stackKind = 'profile';
/** Removes this process's record from the registry of running stacks. */
let unregisterStack = () => undefined;

/**
 * Stop what this process started and take its fixture plugins out again. Returns what could not be undone
 * (an empty list means the stack is gone), so a caller never reports success it did not see.
 */
async function cleanup(stopDocker, backendDir) {
    if (cleanedUp) return [];
    cleanedUp = true;
    const problems = [];
    if (backendDir) {
        try {
            fs.rmSync(path.join(backendDir, 'var', 'e2e-real-hub.flag'), { force: true });
        } catch {
            /* best-effort */
        }
    }
    if (children.length) log('Stopping processes started by this run…');
    for (const child of children.reverse()) killTree(child.pid);
    for (const pid of serverPids.splice(0)) killTree(pid);
    // The servers are down: nothing uses the plugin any more.
    const remaining = await removeFixturePlugins();
    if (remaining.length) problems.push(`fixture plugin(s) still installed: ${remaining.join(', ')}`);
    unregisterStack();
    if (stopDocker && backendDir) {
        const others = otherStacksAlive(REGISTRY_DIR, stackKind);
        if (others.length) {
            warn(`Docker test services stay up: the ${others.map((o) => o.kind).join(', ')} stack still uses them.`);
        } else {
            await runSoft('docker', ['compose', '-f', 'docker-compose.test.yml', 'down'], {
                cwd: backendDir,
            });
        }
    }
    return problems;
}

/**
 * Refuse to start when another process already listens on the port. `waitForHttp` only checks that
 * something answers, so a developer's `next dev` on 3000 (or a backend on 8000) would silently take the
 * place of the stack under test: the walk then ran against the dev backend and failed with events 400s.
 */
async function assertPortFree(host, port, label) {
    if (!(await isPortFree(host, port))) {
        const holder = describePid(listenerPid(port));
        throw new Error(
            `${label} port ${host}:${port} is already in use${holder ? ` by ${holder}` : ''}. Stop the process listening there `
            + `or choose another port (SELFHELP_E2E_${label.toUpperCase()}_PORT).`,
        );
    }
}

/** Poll a URL until it responds below `okBelow`, or time out. */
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

/**
 * Warm both layers before the timed suite so the first golden login reflects
 * steady state, not one-time cold start (opcache fill, Doctrine metadata, JWT
 * signing, Redis, Next SSR + BFF). Best-effort: never throws.
 */
async function warmupStack(baseUrl, backendUrl, { submitForm = true } = {}) {
    log(`Warming up the stack (auth + page render${submitForm ? ' + form submit' : ''}) before the specs…`);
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
        // The kept-alive stack skips the submit: it would leave a row in the QA form's table that no test made.
        if (submitForm && token && pageId && sectionId) {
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


/**
 * Env the backend (`php -S`, console commands) runs with: the test environment on the CI-like database.
 * `kind` `quick` adds the resources only the kept-alive stack owns: its schema (the one it always had), its
 * Redis database and its Mercure topic prefix, so a profile run on the same machine shares none of them.
 */
function buildBackendEnv(backendDir, kind = 'profile') {
    const quick = kind === 'quick';
    return {
        APP_ENV: 'test',
        SELFHELP_PUBLIC_DIR: path.join(backendDir, 'public'),
        // The backend's test container records Mercure updates in memory; this makes it
        // also send them to the test hub, so open pages receive live-sync notices.
        SELFHELP_E2E_REAL_HUB: '1',
        // Let the built-in server handle the login/home page's parallel
        // API calls concurrently (POSIX fork only — ignored on Windows).
        ...(IS_WIN ? {} : { PHP_CLI_SERVER_WORKERS: '4' }),
        // CI sets DATABASE_URL to its MySQL 8.0 service. Locally the same strict
        // server is used instead of whatever `.env.test.local` names (F432); each kind has its own schema.
        ...(process.env.DATABASE_URL ? {} : { DATABASE_URL: quick ? QUICK_DATABASE_URL : PROFILE_DATABASE_URL }),
        ...(quick ? { REDIS_URL: QUICK_REDIS_URL, MERCURE_TOPIC_PREFIX: QUICK_TOPIC_PREFIX } : {}),
    };
}

/** Env of a fixture plugin install or uninstall: the backend env plus the final (suffixed) schema name. */
function buildFixtureEnv(backendEnv) {
    // Final test schema name (APP_ENV=dev install has no dbname_suffix).
    const suiteDatabaseUrl = backendEnv.DATABASE_URL ?? process.env.DATABASE_URL ?? PROFILE_DATABASE_URL;
    return { ...backendEnv, SELFHELP_QA_LIVE_DATABASE_URL: fixtureInstallDatabaseUrl(suiteDatabaseUrl) };
}

/** Empty the kept-alive stack's Redis database (index 5 of the test Redis); best-effort, only that database. */
async function flushQuickRedis() {
    const match = /\/(\d+)\s*$/.exec(QUICK_REDIS_URL.split('?')[0]);
    if (!match || boolEnv('SELFHELP_E2E_SKIP_DOCKER')) return;
    await runSoft('docker', ['exec', 'selfhelp_test_redis', 'redis-cli', '-n', match[1], 'FLUSHDB'], {});
}

/**
 * Hold the Docker bring-up mutex while `fn` runs, so two stacks that start together do not both create the
 * shared test services (`docker compose up` is safe to repeat, not to run twice at once).
 */
async function withDockerLock(fn) {
    const lock = await holdPortWithin(LOCK_HOST, DOCKER_LOCK_PORT, 5 * 60_000);
    if (!lock) throw new Error(`Another stack kept the Docker bring-up busy for 5 minutes (port ${LOCK_HOST}:${DOCKER_LOCK_PORT}).`);
    try {
        return await fn();
    } finally {
        await new Promise((resolve) => lock.close(() => resolve()));
    }
}

/** The schema the stack uses, e.g. `selfhelp_e2e_test` (Symfony appends `_test`, doctrine `dbname_suffix`). */
function databaseName(backendEnv) {
    try {
        return decodeURIComponent(new URL(buildFixtureEnv(backendEnv).SELFHELP_QA_LIVE_DATABASE_URL).pathname.slice(1));
    } catch {
        return '';
    }
}

/** `tests/fixtures/plugins/<id>/scripts/install-qa-fixture.mjs` of the backend. */
function fixtureInstallScript(backendDir, id) {
    return path.join(backendDir, 'tests', 'fixtures', 'plugins', id, 'scripts', 'install-qa-fixture.mjs');
}

/**
 * Start everything a suite needs and leave it running: test services, JWT keys, the QA database, optionally
 * the fixture plugins, the backend (`php -S`), the frontend (`frontendMode` `start`: `next build` + `next start`
 * as the profiles do; `dev`: `next dev`, so edits show without a rebuild) and the warm-up.
 *
 * `onInfo(info)` is called whenever a process or fixture plugin is recorded, so `e2e:up` can write it down
 * before the stack is healthy and `e2e:down` can still stop and clean up after a start that failed.
 */
async function bringUpStack(o) {
    const backendUrl = `http://${o.backendHost}:${o.backendPort}`;
    const baseUrl = `http://${o.frontendHost}:${o.frontendPort}`;
    const logFile = (name) => o.logDir
        ? path.join(o.logDir, `${name}.log`)
        : path.join(FRONTEND_ROOT, `e2e-stack.${name}.log`);
    const info = { pids: {}, fixturePlugins: [] };
    const record = () => o.onInfo?.(info);
    // The process that holds a port once its server answers; stopped with the stack even when the wrapper
    // process that launched it is gone (a crashed runner), and checked by `e2e:down`.
    const recordListener = (name, port) => {
        const pid = listenerPid(port);
        if (!pid) return;
        info.pids[name] = pid;
        serverPids.push(pid);
        record();
    };

    await assertPortFree(o.backendHost, o.backendPort, 'backend');
    await assertPortFree(o.frontendHost, o.frontendPort, 'frontend');
    const checkoutDir = resolveBackendDir();
    // The profile runs use the checkout, as CI does. The kept-alive stack runs on its own copy: its Symfony
    // cache, plugin install state, real-hub flag and uploads then cannot touch a profile run, nor the other way.
    let backendDir = checkoutDir;
    if (o.kind === 'quick') {
        log(`Copying the backend checkout for the kept-alive stack: ${checkoutDir} -> ${QUICK_BACKEND_DIR}…`);
        backendDir = syncBackendSnapshot(checkoutDir, QUICK_BACKEND_DIR);
    }
    activeBackendDir = backendDir;
    log(`Backend: ${backendDir}${o.kind === 'quick' ? ' (own copy)' : ''}`);
    const backendEnv = buildBackendEnv(backendDir, o.kind);

    await withDockerLock(async () => {
        if (!boolEnv('SELFHELP_E2E_SKIP_DOCKER')) {
            log('Starting test services (docker compose -f docker-compose.test.yml up -d --wait)…');
            await run('docker', ['compose', '-f', 'docker-compose.test.yml', 'up', '-d', '--wait'], {
                cwd: checkoutDir,
            });
        }

        if (!process.env.DATABASE_URL && !boolEnv('SELFHELP_E2E_SKIP_DOCKER')) {
            log('Starting the CI-like MySQL 8.0 (docker compose -f docker-compose.migration.yml up -d --wait ci_mysql)…');
            await run('docker', ['compose', '-f', 'docker-compose.migration.yml', 'up', '-d', '--wait', 'ci_mysql'], {
                cwd: checkoutDir,
            });
        }
    });
    log(`Test database: ${redactUrl(backendEnv.DATABASE_URL ?? process.env.DATABASE_URL ?? '(backend env files)')}`);
    if (o.kind === 'quick') {
        log(`Redis: ${QUICK_REDIS_URL} (emptied now); Mercure topic prefix: ${QUICK_TOPIC_PREFIX}`);
        await flushQuickRedis();
    }

    log('Ensuring JWT test keys exist…');
    await runSoft(
        'php',
        ['bin/console', 'lexik:jwt:generate-keypair', '--skip-if-exists', '--no-interaction'],
        { cwd: backendDir, env: backendEnv },
    );

    if (o.resetDb && !boolEnv('SELFHELP_E2E_SKIP_RESET')) {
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
        o.installFixtures
        && !boolEnv('SELFHELP_E2E_SKIP_FIXTURE_PLUGINS')
        && fs.existsSync(fixturePluginsRoot)
    ) {
        const fixtureEnv = buildFixtureEnv(backendEnv);
        log(
            `Fixture plugin database: ${redactUrl(fixtureEnv.SELFHELP_QA_LIVE_DATABASE_URL)} ` +
                `(suite DATABASE_URL ${redactUrl(backendEnv.DATABASE_URL ?? process.env.DATABASE_URL ?? CI_LIKE_DATABASE_URL)} + doctrine test suffix)`,
        );
        for (const entry of fs.readdirSync(fixturePluginsRoot, { withFileTypes: true })) {
            if (!entry.isDirectory()) {
                continue;
            }
            const installScript = fixtureInstallScript(backendDir, entry.name);
            if (!fs.existsSync(installScript)) {
                continue;
            }
            log(`Installing fixture plugin from tests/fixtures/plugins/${entry.name}…`);
            // Recorded before the install: a half-finished install is removed at teardown too.
            installedFixtures.push({ script: installScript, backendDir, env: fixtureEnv });
            info.fixturePlugins.push(entry.name);
            record();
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
    const backendChild = spawnServer(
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
            `${o.backendHost}:${o.backendPort}`,
            '-t',
            'public',
            PHP_SERVER_ROUTER,
        ],
        {
            cwd: backendDir,
            env: backendEnv,
            logFile: logFile('backend'),
            // php.exe itself, not a shell around it: the recorded pid is the process that holds the port.
            shell: false,
        },
    );
    info.pids.backend = backendChild.pid;
    record();
    await waitForHttp(`${backendUrl}/cms-api/v1/health`, { label: 'backend health' });
    recordListener('backendServer', o.backendPort);
    log('Backend is healthy.');

    if (!fs.existsSync(path.join(FRONTEND_ROOT, 'node_modules'))) {
        log('Installing frontend dependencies (npm ci)…');
        await run('npm', ['ci'], { cwd: FRONTEND_ROOT });
    }

    if (!boolEnv('SELFHELP_E2E_SKIP_PW_INSTALL')) {
        log('Ensuring the Playwright Chromium browser is installed…');
        await runSoft('npx', ['playwright', 'install', 'chromium'], { cwd: FRONTEND_ROOT });
    }

    const frontendEnv = {
        // Server-side BFF proxy target (runtime) + asset base URL.
        SYMFONY_INTERNAL_URL: backendUrl,
        NEXT_PUBLIC_API_URL: backendUrl,
        PORT: o.frontendPort,
    };
    let frontendChild;
    if (o.frontendMode === 'dev') {
        removeNextDevTypes();
        log(`Starting Next.js frontend at ${baseUrl} (next dev: edits show without a rebuild)…`);
        frontendChild = spawnServer('frontend', 'npm', ['run', 'dev', '--', '-H', o.frontendHost, '-p', o.frontendPort], {
            cwd: FRONTEND_ROOT,
            env: frontendEnv,
            logFile: logFile('frontend'),
        });
    } else {
        if (!boolEnv('SELFHELP_E2E_SKIP_BUILD')) {
            // Route types a stopped dev server left half-written fail the build's type check (N5). With the
            // kept-alive stack's dev server running they are valid and in use: leave them alone.
            if (otherStacksAlive(REGISTRY_DIR, stackKind).length === 0) removeNextDevTypes();
            const buildTsconfig = writeBuildTsconfig();
            log('Building the frontend (next build)…');
            await run('npm', ['run', 'build'], {
                cwd: FRONTEND_ROOT,
                env: {
                    NEXT_PUBLIC_API_URL: backendUrl,
                    ...(buildTsconfig ? { SELFHELP_E2E_TSCONFIG: buildTsconfig } : {}),
                },
            });
            restoreNextEnvDts();
        }
        log(`Starting Next.js frontend at ${baseUrl} (next start)…`);
        frontendChild = spawnServer('frontend', 'npm', ['run', 'start', '--', '-H', o.frontendHost, '-p', o.frontendPort], {
            cwd: FRONTEND_ROOT,
            env: frontendEnv,
            logFile: logFile('frontend'),
        });
    }
    info.pids.frontend = frontendChild.pid;
    record();
    // `next dev` compiles the home page on its first request.
    await waitForHttp(baseUrl, { label: 'frontend', timeoutMs: o.frontendMode === 'dev' ? 300_000 : 120_000 });
    recordListener('frontendServer', o.frontendPort);
    log('Frontend is up.');

    await warmupStack(baseUrl, backendUrl, { submitForm: o.warmupSubmit });
    return { backendDir, backendUrl, baseUrl, backendEnv, info };
}

/** One suite profile from start to end: the PR gate (`npm run test:golden`, …). */
async function runProfile(profileName, extraPlaywrightArgs) {
    const profile = PROFILES[profileName];
    const externalStack = boolEnv('SELFHELP_E2E_EXTERNAL_STACK');
    const stopDocker = boolEnv('SELFHELP_E2E_STOP_DOCKER');

    const backendHost = envOr('SELFHELP_E2E_BACKEND_HOST', '127.0.0.1');
    const backendPort = envOr('SELFHELP_E2E_BACKEND_PORT', '8000');
    const frontendHost = envOr('SELFHELP_E2E_FRONTEND_HOST', '127.0.0.1');
    const frontendPort = envOr('SELFHELP_E2E_FRONTEND_PORT', '3000');
    const backendUrl = `http://${backendHost}:${backendPort}`;
    const baseUrl = `http://${frontendHost}:${frontendPort}`;

    // Wire signal handlers so Ctrl-C cleans up the child processes too.
    for (const sig of ['SIGINT', 'SIGTERM']) {
        process.on(sig, () => {
            cleanup(stopDocker, activeBackendDir).finally(() => process.exit(sig === 'SIGINT' ? 130 : 143));
        });
    }

    stackKind = 'profile';
    unregisterStack = registerStack(REGISTRY_DIR, stackKind);
    const kept = readState();
    if (kept && stackIsAlive(kept)) {
        log(
            `A kept-alive stack (\`npm run e2e:up\`) runs beside this run: it keeps ${kept.database}, its own backend copy, `
            + 'Redis database and Mercure topic prefix, so neither touches the other.',
        );
    }

    let playwrightCode = 1;
    try {
        if (externalStack) {
            log(`SELFHELP_E2E_EXTERNAL_STACK=1 — using the already-running stack at ${baseUrl}.`);
        } else {
            await bringUpStack({
                kind: 'profile',
                backendHost,
                backendPort,
                frontendHost,
                frontendPort,
                resetDb: profile.resetDb,
                installFixtures: profileName === 'golden' || profileName === 'plugin',
                frontendMode: 'start',
                warmupSubmit: true,
            });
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
        const problems = await cleanup(stopDocker, activeBackendDir);
        for (const problem of problems) warn(`Teardown: ${problem}`);
    }

    process.exit(playwrightCode);
}

// ---------------------------------------------------------------------------------------------
// The kept-alive QA stack: `e2e:up`, `e2e:down`
// ---------------------------------------------------------------------------------------------

/** Written by the runner while it starts and runs; `e2e:down` reads it when there is no state file yet. */
const RUNNER_FILE = path.join(STATE_DIR, 'runner.json');
/** Written by the runner as soon as it holds the runner mutex, so a second `e2e:up` can tell a runner from a stranger. */
const RUNNER_OWNER_FILE = path.join(STATE_DIR, 'runner.owner.json');
/** What a start or stop that failed leaves behind: the reason and what still needs a hand (`e2e:up` prints it). */
const FAILURE_FILE = path.join(STATE_DIR, 'failure.json');
const RUNNER_LOG = path.join(STATE_DIR, 'up.log');
/** Exit code of a runner that did not get the runner mutex: another runner owns the stack. It changed nothing. */
const EXIT_NOT_OWNER = 3;
/** The runner mutex of this process (kept referenced so the port stays held). */
let runnerLock = null;

function readJson(file) {
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        return null;
    }
}

function writeJsonAtomic(file, data) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
    fs.renameSync(tmp, file);
}

/** Is any process of the recorded stack still running (and still the one the stack started)? */
function stackIsAlive(info) {
    if (!info?.pids) return false;
    const at = info.recordedAt ?? info.startedAt;
    return Object.values(info.pids).some((pid) => pid && processState(pid, at) === 'ours');
}

function printUrls(state) {
    process.stdout.write(
        [
            '',
            `  frontend      ${state.frontendUrl}`,
            `  backend       ${state.backendUrl}`,
            `  mercure       ${state.mercureUrl}`,
            `  database      ${state.database}`,
            ...(state.backendDir ? [`  backend copy  ${state.backendDir}`] : []),
            ...(state.redisUrl ? [`  redis         ${state.redisUrl}`] : []),
            ...(state.mercureTopicPrefix ? [`  topic prefix  ${state.mercureTopicPrefix}`] : []),
            `  state         ${path.relative(FRONTEND_ROOT, STATE_FILE)}`,
            '  run specs `npm run test:dev -- <spec files>`; stop with `npm run e2e:down`',
            '',
        ].join('\n'),
    );
}

/** Print the `[e2e-stack]` progress lines the runner wrote since `offset`; returns the new offset. */
function printRunnerProgress(offset) {
    let text;
    try {
        text = fs.readFileSync(RUNNER_LOG, 'utf8');
    } catch {
        return offset;
    }
    if (text.length <= offset) return offset;
    for (const line of text.slice(offset).split('\n')) {
        if (line.includes('[e2e-stack]')) process.stdout.write(`${line}\n`);
    }
    return text.length;
}

/** Do the servers of `state` answer right now? A ready message is only given for a stack that does. */
async function stackAnswers(state) {
    try {
        const health = await fetch(`${state.backendUrl}/cms-api/v1/health`, { signal: AbortSignal.timeout(15_000) });
        if (!health.ok) return false;
        const front = await fetch(state.frontendUrl, { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
        return front.status < 500;
    } catch {
        return false;
    }
}

function printFailure() {
    const failure = readJson(FAILURE_FILE);
    if (!failure) return;
    fail(`Last failure (${failure.at}): ${failure.reason}`);
    for (const problem of failure.problems ?? []) process.stderr.write(`  - ${problem}\n`);
    if (failure.retry) process.stderr.write(`  retry: ${failure.retry}\n`);
}

/**
 * Another runner holds the stack (starting or running). Wait for it to be ready and report it only if it
 * answers. Returns the exit code, or `null` when that runner is gone and the caller may start its own.
 */
async function adoptOwner(deadline) {
    let unknownSince = null;
    while (Date.now() < deadline) {
        const state = readState();
        const ownerNow = readJson(RUNNER_OWNER_FILE);
        // Only the state of the runner that holds the mutex counts: an older state file may be a leftover.
        if (state && ownerNow && state.pids?.runner === ownerNow.pid && stackIsAlive(state)) {
            if (await stackAnswers(state)) {
                log('A kept-alive QA stack is already running; nothing started.');
                printUrls(state);
                return 0;
            }
            fail(`The state file names a stack (${state.frontendUrl}) that does not answer: \`npm run e2e:down\`, then \`npm run e2e:up\`.`);
            return 1;
        }
        if (await isPortFree(LOCK_HOST, RUNNER_LOCK_PORT)) return null;
        const owner = readJson(RUNNER_OWNER_FILE);
        if (owner && processState(owner.pid, owner.at) === 'ours') {
            unknownSince = null;
        } else {
            unknownSince ??= Date.now();
            if (Date.now() - unknownSince > 20_000) {
                fail(
                    `Port ${LOCK_HOST}:${RUNNER_LOCK_PORT} is held by a process that is not a QA stack runner. `
                    + 'Stop it or choose another port (SELFHELP_E2E_LOCK_PORT).',
                );
                return 1;
            }
        }
        await sleep(1000);
    }
    fail('Timed out waiting for the stack another `e2e:up` is starting. `npm run e2e:down` stops it.');
    return 1;
}

/** `npm run e2e:up`: start the kept-alive stack in a detached runner, wait until it answers, then return. */
async function cmdUp(args) {
    const known = new Set(['--with-fixture-plugins', '--reset']);
    const unknown = args.filter((a) => !known.has(a));
    if (unknown.length) {
        fail(`Unknown argument(s) for e2e:up: ${unknown.join(' ')}. Known: ${[...known].join(', ')}.`);
        return 2;
    }
    let withFixturePlugins = args.includes('--with-fixture-plugins');
    const reset = args.includes('--reset');
    const deadline = Date.now() + 25 * 60_000;

    if (reset) {
        log('--reset: stopping the running stack, then starting it again with a fresh database…');
        const recorded = readState() ?? readJson(RUNNER_FILE);
        withFixturePlugins ||= (recorded?.fixturePlugins?.length ?? 0) > 0;
        if ((await cmdDown()) !== 0) {
            fail('The running stack did not stop completely, so nothing was started. Fix what is listed above, then `npm run e2e:down`.');
            return 1;
        }
    } else if (!(await isPortFree(LOCK_HOST, RUNNER_LOCK_PORT))) {
        // Nothing is started or changed before ownership: a runner already holds the stack.
        const code = await adoptOwner(deadline);
        if (code !== null) return code;
    }

    fs.mkdirSync(STATE_DIR, { recursive: true });
    log(`Starting the kept-alive QA stack in the background (progress: ${path.relative(FRONTEND_ROOT, RUNNER_LOG)})…`);
    const offsetAtStart = (() => {
        try {
            return fs.statSync(RUNNER_LOG).size;
        } catch {
            return 0;
        }
    })();
    // Appended, never truncated: a second starter must not wipe the log of the runner that won.
    const out = fs.openSync(RUNNER_LOG, 'a');
    const runner = spawn(
        process.execPath,
        [process.argv[1], 'up-runner', ...(withFixturePlugins ? ['--with-fixture-plugins'] : [])],
        { cwd: FRONTEND_ROOT, env: process.env, detached: true, stdio: ['ignore', out, out], windowsHide: true },
    );
    let runnerExit = null;
    runner.on('exit', (code) => {
        runnerExit = code ?? 1;
    });
    runner.unref();
    fs.closeSync(out);

    // Ctrl-C while the stack this command started is still coming up ends that start, with its teardown.
    // A command that only waits for another start leaves that start alone.
    for (const sig of ['SIGINT', 'SIGTERM']) {
        process.on(sig, () => {
            const owns = readJson(RUNNER_FILE)?.pids?.runner === runner.pid;
            if (!owns) process.exit(sig === 'SIGINT' ? 130 : 143);
            warn(`${sig}: ending the start this command made and stopping what it started…`);
            cmdDown().finally(() => process.exit(sig === 'SIGINT' ? 130 : 143));
        });
    }

    let offset = offsetAtStart;
    while (Date.now() < deadline) {
        offset = printRunnerProgress(offset);
        const state = readState();
        // Ready only when the runner this command started wrote the state and the servers answer.
        if (state && state.pids?.runner === runner.pid) {
            if (!(await stackAnswers(state))) {
                fail(`The stack ${state.frontendUrl} is recorded but does not answer; see ${path.relative(FRONTEND_ROOT, RUNNER_LOG)}.`);
                return 1;
            }
            log('The kept-alive QA stack is up.');
            printUrls(state);
            return 0;
        }
        if (runnerExit !== null) {
            offset = printRunnerProgress(offset);
            if (runnerExit === EXIT_NOT_OWNER) {
                // Another start won the mutex first (it changed nothing for us to undo): report on that one.
                const code = await adoptOwner(deadline);
                if (code !== null) return code;
                fail('The start that held the stack ended before it was ready; run `npm run e2e:up` again.');
                printFailure();
                return 1;
            }
            fail(`The stack did not start (runner exit code ${runnerExit}). See ${path.relative(FRONTEND_ROOT, RUNNER_LOG)}.`);
            printFailure();
            if (fs.existsSync(RUNNER_FILE)) {
                fail('The runner ended without cleaning up: `npm run e2e:down` stops what it started, then `npm run e2e:up` starts again.');
            }
            return 1;
        }
        await sleep(1000);
    }
    fail('Timed out waiting for the stack. It may still be starting; `npm run e2e:down` stops it.');
    return 1;
}

/**
 * Take back what a recorded stack left in the backend copy and the checkout, once its processes are gone:
 * the fixture plugins, the real-hub flag, the generated Next files. Returns what could not be undone.
 */
async function cleanupRecordedFiles(info) {
    const problems = [];
    const backendDir = info.backendDir ?? QUICK_BACKEND_DIR;
    if (fs.existsSync(path.join(backendDir, 'composer.json'))) {
        activeBackendDir = backendDir;
        try {
            fs.rmSync(path.join(backendDir, 'var', 'e2e-real-hub.flag'), { force: true });
        } catch {
            /* best-effort */
        }
        const fixtureEnv = buildFixtureEnv(buildBackendEnv(backendDir, 'quick'));
        for (const id of info.fixturePlugins ?? []) {
            installedFixtures.push({ script: fixtureInstallScript(backendDir, id), backendDir, env: fixtureEnv });
        }
        const remaining = await removeFixturePlugins();
        if (remaining.length) problems.push(`fixture plugin(s) still installed in ${backendDir}: ${remaining.join(', ')}`);
    }
    restoreNextEnvDts();
    // A profile run may be type-checking against these files right now: leave them to its own pre-build clean-up.
    if (otherStacksAlive(REGISTRY_DIR, 'quick').length === 0) removeNextDevTypes();
    return problems;
}

/**
 * `npm run e2e:down`: stop what `e2e:up` started (and only that), take the fixture plugins out of the stack's
 * backend copy, delete the state file. Works from another terminal and when the processes are already gone.
 * It reports success only when the processes are gone, their ports are free and the plugins are out; otherwise
 * it keeps the recorded state, says what is left and exits 1, so `npm run e2e:down` can be run again. The
 * Docker test services stay up (`SELFHELP_E2E_STOP_DOCKER=1` stops them, unless a profile run still uses them).
 */
async function cmdDown() {
    const info = readState() ?? readJson(RUNNER_FILE);
    if (!info) {
        // A start that failed before anything was recorded leaves only its failure note: it is read, so drop it.
        fs.rmSync(FAILURE_FILE, { force: true });
        log('No kept-alive QA stack is recorded; nothing to stop.');
        return 0;
    }

    // The runner first (it holds the mutex and would react to its servers going away), then its servers.
    const stop = await stopRecordedStack(info, { onLog: log, onWarn: warn });
    const problems = [...stop.problems];

    // Nobody starts a stack while this one is cleaned up.
    const lock = await holdPortWithin(LOCK_HOST, RUNNER_LOCK_PORT, 15_000);
    if (!lock) {
        problems.push('another `e2e:up` took the stack over while it was being stopped; it was left alone');
    } else {
        try {
            problems.push(...(await cleanupRecordedFiles(info)));
        } finally {
            await new Promise((resolve) => lock.close(() => resolve()));
        }
    }

    if (problems.length) {
        fail('The kept-alive QA stack is NOT completely stopped:');
        for (const problem of problems) process.stderr.write(`  - ${problem}\n`);
        process.stderr.write('  The recorded state is kept; fix the cause and run `npm run e2e:down` again.\n');
        writeJsonAtomic(FAILURE_FILE, {
            at: new Date().toISOString(),
            reason: 'e2e:down could not stop everything',
            problems,
            retry: '`npm run e2e:down`',
        });
        return 1;
    }

    fs.rmSync(STATE_FILE, { force: true });
    fs.rmSync(RUNNER_FILE, { force: true });
    fs.rmSync(RUNNER_OWNER_FILE, { force: true });
    fs.rmSync(FAILURE_FILE, { force: true });
    if (boolEnv('SELFHELP_E2E_STOP_DOCKER')) {
        const others = otherStacksAlive(REGISTRY_DIR, 'quick');
        if (others.length) {
            warn(`Docker test services stay up: the ${others.map((o) => o.kind).join(', ')} stack still uses them.`);
        } else {
            await runSoft('docker', ['compose', '-f', 'docker-compose.test.yml', 'down'], { cwd: resolveBackendDir() });
        }
    }
    log('The kept-alive QA stack is stopped.');
    return 0;
}

/** The detached runner behind `e2e:up`: owns the stack, starts it, writes the state file, then supervises the servers. */
async function cmdUpRunner(args) {
    // 1. Ownership before any side effect: one runner holds the mutex port; the others leave without changing anything.
    runnerLock = await holdPort(LOCK_HOST, RUNNER_LOCK_PORT);
    if (!runnerLock) {
        log('Another runner owns the kept-alive stack; this start changes nothing.');
        process.exit(EXIT_NOT_OWNER);
    }
    const stopDocker = boolEnv('SELFHELP_E2E_STOP_DOCKER');
    const startedAtRunner = new Date().toISOString();
    let supervising = false;
    let finished = false;
    let latest = { pids: {}, fixturePlugins: [] };
    stackKind = 'quick';
    writeJsonAtomic(RUNNER_OWNER_FILE, { pid: process.pid, at: new Date().toISOString() });
    unregisterStack = registerStack(REGISTRY_DIR, stackKind);

    // Written from the first moment, so `e2e:down` can check these ports even after a start that crashed early.
    const plannedBackendUrl = `http://${envOr('SELFHELP_E2E_BACKEND_HOST', '127.0.0.1')}:${envOr('SELFHELP_E2E_BACKEND_PORT', UP_DEFAULT_BACKEND_PORT)}`;
    const plannedFrontendUrl = `http://${envOr('SELFHELP_E2E_FRONTEND_HOST', '127.0.0.1')}:${envOr('SELFHELP_E2E_FRONTEND_PORT', UP_DEFAULT_FRONTEND_PORT)}`;
    const writeRunner = (info) => {
        latest = info;
        writeJsonAtomic(RUNNER_FILE, {
            startedAt: startedAtRunner,
            recordedAt: new Date().toISOString(),
            backendUrl: plannedBackendUrl,
            frontendUrl: plannedFrontendUrl,
            backendDir: QUICK_BACKEND_DIR,
            pids: { runner: process.pid, ...info.pids },
            fixturePlugins: info.fixturePlugins,
        });
    };
    const finish = async (code, reason) => {
        if (finished) return;
        finished = true;
        // Not `e2e:down` (which kills this process first); the runner ends itself only when it fails or
        // is asked to stop by a signal, and cleans up the same way, reporting what it could not undo.
        const problems = await cleanup(stopDocker, activeBackendDir);
        restoreNextEnvDts();
        if (otherStacksAlive(REGISTRY_DIR, 'quick').length === 0) removeNextDevTypes();
        fs.rmSync(STATE_FILE, { force: true });
        if (problems.length) {
            writeJsonAtomic(FAILURE_FILE, { at: new Date().toISOString(), reason, problems, retry: '`npm run e2e:down`' });
            // The recorded processes and fixture plugins stay in runner.json, so `e2e:down` can finish the job.
            fs.rmSync(RUNNER_OWNER_FILE, { force: true });
            process.exit(code || 1);
        }
        fs.rmSync(RUNNER_FILE, { force: true });
        fs.rmSync(RUNNER_OWNER_FILE, { force: true });
        if (code !== 0 && code !== 130 && code !== 143) {
            writeJsonAtomic(FAILURE_FILE, { at: new Date().toISOString(), reason, problems: [], retry: '`npm run e2e:up`' });
        }
        process.exit(code);
    };
    for (const sig of ['SIGINT', 'SIGTERM']) {
        process.on(sig, () => {
            void finish(sig === 'SIGINT' ? 130 : 143, `the runner received ${sig}`);
        });
    }

    try {
        // 2. What an earlier runner that died left behind (servers, fixture plugins), before anything new starts.
        const leftovers = readState() ?? readJson(RUNNER_FILE);
        if (leftovers) {
            warn('Leftovers of a stack that is no longer running were found; cleaning them up first.');
            const stop = await stopRecordedStack(leftovers, { onLog: log, onWarn: warn });
            const problems = [...stop.problems, ...(await cleanupRecordedFiles(leftovers))];
            if (problems.length) {
                writeJsonAtomic(FAILURE_FILE, {
                    at: new Date().toISOString(),
                    reason: 'leftovers of an earlier stack could not be removed',
                    problems,
                    retry: '`npm run e2e:down`',
                });
                fail(`Leftovers of an earlier stack could not be removed: ${problems.join('; ')}`);
                fs.rmSync(RUNNER_OWNER_FILE, { force: true });
                process.exit(1);
            }
            fs.rmSync(STATE_FILE, { force: true });
        }
        fs.rmSync(FAILURE_FILE, { force: true });
        writeRunner(latest);

        // 3. The stack.
        const stack = await bringUpStack({
            kind: 'quick',
            backendHost: envOr('SELFHELP_E2E_BACKEND_HOST', '127.0.0.1'),
            backendPort: envOr('SELFHELP_E2E_BACKEND_PORT', UP_DEFAULT_BACKEND_PORT),
            frontendHost: envOr('SELFHELP_E2E_FRONTEND_HOST', '127.0.0.1'),
            frontendPort: envOr('SELFHELP_E2E_FRONTEND_PORT', UP_DEFAULT_FRONTEND_PORT),
            resetDb: true,
            installFixtures: args.includes('--with-fixture-plugins'),
            frontendMode: 'dev',
            warmupSubmit: false,
            logDir: STATE_DIR,
            onInfo: writeRunner,
        });
        const state = {
            backendUrl: stack.backendUrl,
            frontendUrl: stack.baseUrl,
            mercureUrl: envOr('SELFHELP_E2E_MERCURE_URL', TEST_MERCURE_URL),
            database: databaseName(stack.backendEnv),
            startedAt: new Date().toISOString(),
            fixturePlugins: stack.info.fixturePlugins,
            pids: { runner: process.pid, ...stack.info.pids },
            // Where this stack keeps what it owns (nothing of it is shared with a profile run).
            backendDir: stack.backendDir,
            redisUrl: stack.backendEnv.REDIS_URL,
            mercureTopicPrefix: stack.backendEnv.MERCURE_TOPIC_PREFIX,
        };
        writeJsonAtomic(STATE_FILE, state);
        log(`The kept-alive QA stack is ready: ${state.frontendUrl} (backend ${state.backendUrl}).`);
        supervising = true;
    } catch (err) {
        fail(err.message);
        await finish(1, err.message);
    }

    // A server that ends by itself leaves a state file that lies: end the stack and say why.
    for (const child of children) {
        child.on('close', (code) => {
            if (!supervising) return;
            fail(`A stack server ended on its own (exit code ${code}); stopping the stack.`);
            void finish(1, `a stack server ended on its own (exit code ${code})`);
        });
    }
    setInterval(() => undefined, 60_000);
}

async function main() {
    const [command, ...rest] = process.argv.slice(2);
    if (command === 'up') process.exit(await cmdUp(rest));
    if (command === 'up-runner') return cmdUpRunner(rest);
    if (command === 'down') process.exit(await cmdDown());

    if (!PROFILES[command]) {
        fail(
            `Unknown or missing suite profile "${command ?? ''}". ` +
                `Valid profiles: ${Object.keys(PROFILES).join(', ')}; or \`up\` / \`down\` for the kept-alive stack.`,
        );
        process.exit(2);
    }
    return runProfile(command, rest);
}

main().catch((err) => {
    fail(err.message);
    cleanup(boolEnv('SELFHELP_E2E_STOP_DOCKER'), activeBackendDir).finally(() => process.exit(1));
});