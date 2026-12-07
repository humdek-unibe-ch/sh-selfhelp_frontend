/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The pictures helper and the console-error rule of `e2e/utils/shots.ts`. They need no stack data (the pages
 * are blank), only a browser, so they run with the other journeys: `npm run test:dev -- e2e/shots`.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { expect, pageShots, test } from '../utils/shots';

// Playwright runs from the frontend root (where `playwright.config.ts` is).
const FRONTEND_ROOT = process.cwd();
const requireFromRoot = createRequire(path.join(FRONTEND_ROOT, 'package.json'));

interface INestedResult {
    title: string;
    status: string;
    message: string;
}

interface IJsonResult {
    status?: string;
    error?: { message?: string };
    errors?: Array<{ message?: string }>;
}

interface IJsonSuite {
    specs?: Array<{ title: string; tests?: Array<{ results?: IJsonResult[] }> }>;
    suites?: IJsonSuite[];
}

// The report keeps the terminal colour codes of the messages.
const COLOUR_CODES = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

/** The tests of a Playwright JSON report, flattened: title, final status and the error text of each. */
function readNestedResults(jsonFile: string): INestedResult[] {
    const report = JSON.parse(fs.readFileSync(jsonFile, 'utf8')) as IJsonSuite;
    const found: INestedResult[] = [];
    const walk = (suite: IJsonSuite): void => {
        for (const spec of suite.specs ?? []) {
            for (const entry of spec.tests ?? []) {
                const last = entry.results?.[entry.results.length - 1];
                const text = [last?.error?.message, ...(last?.errors ?? []).map((e) => e.message)].join('\n');
                found.push({ title: spec.title, status: last?.status ?? 'missing', message: text.replace(COLOUR_CODES, '') });
            }
        }
        for (const child of suite.suites ?? []) walk(child);
    };
    walk(report);
    return found;
}

test.describe('pictures helper and console-error rule', () => {
    test('the console-error rule fails a test that logged an error, names it, and does not blame other failures', async () => {
        test.setTimeout(180_000);
        // The inner tests (`console-rule.fixture.ts`) run in their own Playwright process, with the real helper,
        // and their outcome is read from its JSON report. This test is red when the helper does not capture the
        // message, does not enforce it at the end of a test, or fails for another reason than the injected one.
        const out = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-console-rule-'));
        try {
            const jsonFile = path.join(out, 'result.json');
            const env: NodeJS.ProcessEnv = { ...process.env, QA_NESTED_JSON: jsonFile, QA_NESTED_OUT: path.join(out, 'output') };
            // The inner run is a new top-level Playwright run, not a child of this worker.
            for (const key of Object.keys(env)) {
                if (key.startsWith('TEST_') || key.startsWith('PW_') || key.startsWith('PLAYWRIGHT_')) delete env[key];
            }
            const run = spawnSync(
                process.execPath,
                [
                    requireFromRoot.resolve('@playwright/test/cli'),
                    'test',
                    '-c',
                    path.join(FRONTEND_ROOT, 'e2e', 'shots', 'console-rule.fixture.config.ts'),
                ],
                { env, encoding: 'utf8', windowsHide: true, cwd: FRONTEND_ROOT },
            );
            expect(fs.existsSync(jsonFile), `the inner run wrote no report:\n${run.stdout}\n${run.stderr}`).toBe(true);
            const results = readNestedResults(jsonFile);
            const byTitle = (title: string) => {
                const found = results.find((r) => r.title === title);
                if (!found) throw new Error(`The inner test "${title}" did not run (ran: ${results.map((r) => r.title).join(', ')})`);
                return found;
            };

            expect(byTitle('clean page').status, 'a page without errors passes').toBe('passed');

            const consoleError = byTitle('logs a console error');
            expect(consoleError.status, 'a console error fails the test').toBe('failed');
            expect(consoleError.message).toContain('The page logged errors during the test');
            expect(consoleError.message).toContain('console.error: qa injected console error');

            const pageError = byTitle('throws an uncaught page error');
            expect(pageError.status, 'an uncaught page error fails the test').toBe('failed');
            expect(pageError.message).toContain('The page logged errors during the test');
            expect(pageError.message).toContain('page error: qa injected page error');

            const unrelated = byTitle('fails for an unrelated reason');
            expect(unrelated.status).toBe('failed');
            expect(unrelated.message).toContain('qa unrelated failure');
            expect(unrelated.message, 'the rule must not blame a failure that is not a console error').not.toContain(
                'The page logged errors during the test',
            );
        } finally {
            fs.rmSync(out, { recursive: true, force: true });
        }
    });

    test('a picture is saved only when the shots folder is set, named check-size-state in lower case', async ({ page }) => {
        const shots = pageShots(page);
        await page.goto('about:blank');
        const original = page.viewportSize();
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-shots-'));
        const configured = process.env.SELFHELP_E2E_SHOTS;
        try {
            delete process.env.SELFHELP_E2E_SHOTS;
            expect(await shots.take('Check One', 'desktop', 'Some State'), 'nothing is saved without the folder').toBeNull();

            process.env.SELFHELP_E2E_SHOTS = folder;
            const phone = await shots.take('Check One', 'phone', 'Some State');
            const desktop = await shots.take('Check One', 'desktop', 'Some State');
            expect(phone && path.basename(phone)).toBe('check-one-phone-some-state.png');
            expect(desktop && path.basename(desktop)).toBe('check-one-desktop-some-state.png');
            expect(fs.readdirSync(folder).sort()).toEqual([
                'check-one-desktop-some-state.png',
                'check-one-phone-some-state.png',
            ]);
            expect(page.viewportSize(), 'the window size is put back after a picture').toEqual(original);
        } finally {
            if (configured === undefined) delete process.env.SELFHELP_E2E_SHOTS;
            else process.env.SELFHELP_E2E_SHOTS = configured;
            fs.rmSync(folder, { recursive: true, force: true });
        }
    });
});
