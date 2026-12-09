/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Playwright config of the console-error rule self-test: it runs `console-rule.fixture.ts` and nothing else,
 * writes its JSON result and its output where the outer test says (`QA_NESTED_JSON`, `QA_NESTED_OUT`), so
 * nothing lands in the repository.
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: '.',
    testMatch: /console-rule\.fixture\.ts$/,
    fullyParallel: false,
    workers: 1,
    retries: 0,
    timeout: 60_000,
    expect: { timeout: 5_000 },
    reporter: [['json', { outputFile: process.env.QA_NESTED_JSON }]],
    outputDir: process.env.QA_NESTED_OUT,
    use: { trace: 'off', screenshot: 'off', video: 'off' },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
