/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Pictures of every state of a screen, and the console-error rule, for journeys that run against the
 * kept-alive QA stack (`npm run test:dev`, `docs/developer/e2e-profiles.md`).
 *
 *   import { expect, pageShots, test } from '../utils/shots';
 *
 *   test('a visitor sees the sign-in form', async ({ page }) => {
 *       const shots = pageShots(page);              // right after the page is opened
 *       await page.goto('/login');
 *       await shots.take('auth-login', 'desktop', 'empty');
 *       await shots.take('auth-login', 'phone', 'empty');
 *   });
 *
 * - `take(checkId, size, state)` sets the viewport of `size`, waits until the page is settled
 *   (`waitUntilSettled`) and saves `<SELFHELP_E2E_SHOTS>/<checkId>-<size>-<state>.png`, lower case, no
 *   spaces. It saves only when `SELFHELP_E2E_SHOTS` names a folder (a worker sets it to
 *   `concepts/work/<task>/shots/part-<N>/`); pictures are never committed.
 * - A console error or an uncaught page error that is not in {@link CONSOLE_ALLOWLIST} fails the test
 *   when it ends, naming the message. That needs the `test` exported here instead of the one of
 *   `@playwright/test` (an automatic fixture does the check).
 *
 * The size table and the file-name rule live here once; the mobile web specs keep a small copy
 * (`sh-selfhelp_mobile/e2e/web/utils/shots.ts`) that must match it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type ConsoleMessage, type Page } from '@playwright/test';
import { waitUntilSettled } from './formList';

export { expect };

/** The two sizes a picture is taken at. */
export const SHOT_SIZES = {
    desktop: { width: 1440, height: 900 },
    phone: { width: 375, height: 812 },
} as const;

export type TShotSize = keyof typeof SHOT_SIZES;

/**
 * Console messages that are known to be harmless and so do not fail a test. Every entry says why; add one
 * only when the message is not a defect of the screen under test.
 */
export const CONSOLE_ALLOWLIST: ReadonlyArray<{ pattern: RegExp; url?: RegExp; why: string }> = [
    {
        // An anonymous visitor's first call for the signed-in user answers 401 by design; the browser logs
        // every failed fetch as a console error although the page handles it (seen on /login and /reset).
        pattern: /Failed to load resource: the server responded with a status of 401/,
        url: /\/api\/auth\/user-data(\?|$)/,
        why: 'the user-data read of a signed-out visitor is answered 401 on purpose',
    },
    {
        // The system-texts journey saves a mail body without its required link; the server refuses it with
        // 400 placeholder_missing and the editor shows the message under the field (the state under test).
        pattern: /Failed to load resource: the server responded with a status of 400/,
        url: /\/admin\/texts\/system(\?|$)/,
        why: 'a system text without a required placeholder is refused 400 on purpose',
    },
    {
        // The system-texts journey saves over a text another tab changed; the server refuses it with
        // 409 text_changed and the screen offers "Reload texts" (the state under test).
        pattern: /Failed to load resource: the server responded with a status of 409/,
        url: /\/admin\/texts\/system(\?|$)/,
        why: 'a save over a text someone else changed is refused 409 on purpose',
    },
];

export interface IPageShots {
    /** Take (and, when `SELFHELP_E2E_SHOTS` is set, save) a picture; returns the file or `null` when nothing is saved. */
    take(checkId: string, size: TShotSize, state: string): Promise<string | null>;
    /** The console errors and page errors seen so far that are not allowlisted. */
    problems(): string[];
}

const watchers = new Map<string, IPageShots[]>();

/** Lower case, letters and digits joined by single dashes: a part of a picture's file name. */
export function shotName(part: string): string {
    return part.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function describeConsole(message: ConsoleMessage): string {
    const where = message.location();
    const at = where.url ? ` (${where.url}${where.lineNumber ? `:${where.lineNumber}` : ''})` : '';
    return `console.error: ${message.text()}${at}`;
}

/**
 * Watch `page` for console errors and page errors and return the picture helper. Call it right after the
 * page is opened, inside a test.
 */
export function pageShots(page: Page): IPageShots {
    const seen: string[] = [];
    page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const text = message.text();
        const url = message.location().url;
        if (CONSOLE_ALLOWLIST.some((entry) => entry.pattern.test(text) && (!entry.url || entry.url.test(url)))) return;
        seen.push(describeConsole(message));
    });
    page.on('pageerror', (error) => {
        seen.push(`page error: ${error.message}`);
    });

    const shots: IPageShots = {
        async take(checkId, size, state) {
            const previous = page.viewportSize();
            await page.setViewportSize(SHOT_SIZES[size]);
            await waitUntilSettled(page);
            const folder = process.env.SELFHELP_E2E_SHOTS;
            let file: string | null = null;
            if (folder) {
                file = path.join(folder, `${shotName(checkId)}-${size}-${shotName(state)}.png`);
                fs.mkdirSync(path.dirname(file), { recursive: true });
                // `next dev` draws its round "N" badge over the bottom-left corner and hides footer text; hide it in pictures only.
                await page.screenshot({ path: file, fullPage: true, style: 'nextjs-portal { display: none !important; }' });
            }
            if (previous) await page.setViewportSize(previous);
            return file;
        },
        problems: () => [...seen],
    };

    const testId = base.info().testId;
    watchers.set(testId, [...(watchers.get(testId) ?? []), shots]);
    return shots;
}

/** `test` with the console-error rule: after the test, any watched page that logged a console or page error fails it. */
export const test = base.extend<{ consoleRule: void }>({
    consoleRule: [
        // Playwright reads the fixtures a function uses from its first parameter's pattern; this one needs none.
        async ({}, use, testInfo) => {
            await use();
            const problems = (watchers.get(testInfo.testId) ?? []).flatMap((shots) => shots.problems());
            watchers.delete(testInfo.testId);
            if (problems.length > 0) {
                throw new Error(`The page logged errors during the test:\n- ${problems.join('\n- ')}`);
            }
        },
        { auto: true },
    ],
});
