/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin Languages screen: mark deleted, Show deleted, Restore, default not deletable (D267).
 *
 * Creates a run-unique language, deletes it, pictures the list, restores it, pictures again,
 * opens the default row's delete affordance state, then removes the language again.
 */
import type { Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { runId } from '../utils/runId';
import { expect, pageShots, test, type IPageShots } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

/**
 * Locale must be xx-XX for the create form; brief's bare `zz` is not accepted by validation.
 * Unique per run so a leftover marked language from a failed run does not collide on locale.
 */
const RUN = runId();
const LANGUAGE_NAME = `qa_dbf_${RUN}`;

function localeFromRun(run: string): string {
    const raw = run.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(-4).padEnd(4, 'z');
    const mapped = [...raw]
        .map((c) => (c >= '0' && c <= '9' ? String.fromCharCode('a'.charCodeAt(0) + Number(c)) : c))
        .join('');
    return `${mapped.slice(0, 2)}-${mapped.slice(2, 4).toUpperCase()}`;
}

const LOCALE = localeFromRun(RUN);

async function signInAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await gotoLogin(page, admin.loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, admin.email, admin.password, admin.loginKeyword);
    await waitUntilSettled(page);
}

async function takeBoth(shots: IPageShots, state: string): Promise<void> {
    await shots.take('admin-languages', 'desktop', state);
    await shots.take('admin-languages', 'phone', state);
}

async function openLanguages(page: Page): Promise<void> {
    await page.goto('/admin/languages');
    await expect(page.getByRole('heading', { name: 'Languages' })).toBeVisible({ timeout: 15_000 });
    await waitUntilSettled(page);
}

async function createLanguage(page: Page): Promise<void> {
    await page.getByRole('button', { name: /Add Language/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Locale').fill(LOCALE);
    await dialog.getByLabel('Language Name').fill(LANGUAGE_NAME);
    await dialog.getByLabel('CSV Separator').fill(',');
    await dialog.getByRole('button', { name: /Create Language/i }).click();
    await expect(page.getByRole('row').filter({ hasText: LANGUAGE_NAME })).toBeVisible({ timeout: 15_000 });
    await waitUntilSettled(page);
}

async function deleteLanguageByName(page: Page, name: string): Promise<void> {
    const row = page.getByRole('row').filter({ hasText: name });
    await row.getByRole('button', { name: 'Delete language' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Confirm Language Name').fill(name);
    await dialog.getByRole('button', { name: /Delete language/i }).click();
    await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(0, { timeout: 15_000 });
    await waitUntilSettled(page);
}

test.describe('admin: Languages mark deleted and restore', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the Languages admin E2E.');

    test('delete, show deleted, restore, default not deletable', async ({ page }) => {
        const shots = pageShots(page);
        await signInAdmin(page);
        await openLanguages(page);

        await createLanguage(page);
        await deleteLanguageByName(page, LANGUAGE_NAME);
        await expect(page.getByRole('row').filter({ hasText: LANGUAGE_NAME })).toHaveCount(0);
        await takeBoth(shots, 'list after delete');

        // The pages list in the shell can also mount a Show deleted switch; target this screen's one.
        const showDeleted = page.getByRole('switch', {
            name: /Include deleted languages/,
        });
        await showDeleted.click();
        const markedRow = page.getByRole('row').filter({ hasText: LANGUAGE_NAME });
        await expect(markedRow).toBeVisible({ timeout: 15_000 });
        await expect(markedRow.getByTestId('deleted-badge')).toBeVisible();
        await expect(markedRow.getByRole('button', { name: 'Restore language' })).toBeVisible();
        await takeBoth(shots, 'deleted shown');

        await markedRow.getByRole('button', { name: 'Restore language' }).click();
        const liveRow = page.getByRole('row').filter({ hasText: LANGUAGE_NAME });
        await expect(liveRow.getByTestId('deleted-badge')).toHaveCount(0, { timeout: 15_000 });
        await expect(liveRow).toBeVisible();
        await takeBoth(shots, 'restored');

        // Default row: "Default" marker, no Delete language button on that row.
        const defaultMarker = page.getByTestId('default-language-no-delete');
        await expect(defaultMarker).toBeVisible();
        await defaultMarker.hover();
        await takeBoth(shots, 'default not deletable');

        // Cleanup: turn off show deleted if needed, delete the qa language again.
        if (await showDeleted.isChecked()) {
            await showDeleted.click();
        }
        await expect(page.getByRole('row').filter({ hasText: LANGUAGE_NAME })).toBeVisible();
        await deleteLanguageByName(page, LANGUAGE_NAME);
    });
});
