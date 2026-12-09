/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Inner tests of the console-error rule self-test (`shots-helper.spec.ts`). They are NOT part of any normal
 * run: the file name does not match Playwright's spec pattern, and only `console-rule.fixture.config.ts` picks
 * it up, in a separate Playwright process the self-test starts. Each test says what the outer test expects:
 *
 * - `clean page`: passes.
 * - `logs a console error`: must fail, with the rule's message naming the injected text.
 * - `throws an uncaught page error`: must fail, with the rule's message naming the page error.
 * - `fails for an unrelated reason`: must fail, WITHOUT the rule's message (so the outer test can tell the rule
 *   from any other failure).
 */
import { expect, pageShots, test } from '../utils/shots';

test('clean page', async ({ page }) => {
    const shots = pageShots(page);
    await page.goto('about:blank');
    await page.evaluate(() => console.warn('qa injected console warning (not an error)'));
    expect(shots.problems()).toEqual([]);
});

test('logs a console error', async ({ page }) => {
    const shots = pageShots(page);
    await page.goto('about:blank');
    await page.evaluate(() => console.error('qa injected console error'));
    // The browser reports the message a moment later; the rule itself fails the test when it ends.
    await expect.poll(() => shots.problems().length).toBeGreaterThan(0);
});

test('throws an uncaught page error', async ({ page }) => {
    const shots = pageShots(page);
    await page.goto('about:blank');
    await page.evaluate(() => {
        setTimeout(() => {
            throw new Error('qa injected page error');
        }, 0);
    });
    await expect.poll(() => shots.problems().length).toBeGreaterThan(0);
});

test('fails for an unrelated reason', async ({ page }) => {
    pageShots(page);
    await page.goto('about:blank');
    throw new Error('qa unrelated failure');
});
