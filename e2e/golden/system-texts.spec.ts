/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Golden journey (web admin): the built-in texts.
 *
 *   - the System texts screen (`/admin/system-texts`): grouped by area; a key shipped in English only, its German
 *     inherited, a German override, the reset back to built-in; a long text (a mail body); a reader without
 *     `admin.text.update` (read only); the history of the overrides and a save over another tab's change refused
 *     with `409 text_changed`, then reloaded;
 *   - the configuration editor: the mail texts in place on `sh-mail-config` (English, a German override, a body
 *     without its required link placeholder refused by the server) and the "Mobile app texts" cards of
 *     `sh-mobile-config`;
 *   - the Translations screen: units of every kind and a restricted editor's list.
 *
 * Personas of `QaBaselineFixture`: `qa.admin` and the read-only persona of `admin.text.read`
 * (`qa.read.text@selfhelp.test`). Every override the journey writes is reset at its end.
 */
import type { Locator, Page } from '@playwright/test';
import { personaPassword, readPersonaEmail } from '../utils/access';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { runId } from '../utils/runId';
import { expect, pageShots, test, type IPageShots } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const SHIPPED_ENGLISH_ONLY = 'web.form_list.add';
const LONG_TEXT = 'mail.confirm.body';
const GERMAN_OVERRIDE = 'Eintrag anlegen (QA)';

/**
 * Sign in once the login page has read itself: its first user-data answer (401) deletes the auth cookie, and a sign-in
 * sent before that answer arrives loses its fresh cookie (see `e2e/auth/authenticated-redirects.spec.ts`).
 */
async function signIn(page: Page, email: string, password: string): Promise<void> {
    const loginKeyword = adminCreds().loginKeyword;
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, email, password, loginKeyword);
    await waitUntilSettled(page);
}

async function signInAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await signIn(page, admin.email, admin.password);
}

async function signInTextReader(page: Page): Promise<void> {
    await signIn(page, readPersonaEmail('admin.text.read'), personaPassword());
}

async function takeBoth(shots: IPageShots, checkId: string, state: string): Promise<void> {
    await shots.take(checkId, 'desktop', state);
    await shots.take(checkId, 'phone', state);
}

/** Choose the editing language by its locale among the language buttons of `scope`. */
async function editIn(scope: Page | Locator, locale: string): Promise<void> {
    await scope.getByRole('button', { name: new RegExp(`^Edit .*\\(${locale}\\)`) }).first().click();
}

function entry(page: Page, key: string): Locator {
    return page.getByTestId(`system-text-${key}`);
}

async function openSystemTexts(page: Page): Promise<void> {
    await page.goto('/admin/system-texts');
    await expect(page.getByRole('heading', { name: 'System texts' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/^\d+ of \d+ texts$/)).toBeVisible({ timeout: 30_000 });
    await waitUntilSettled(page);
}

async function search(page: Page, text: string): Promise<void> {
    await page.getByRole('textbox', { name: 'Search system texts' }).fill(text);
}

async function saveTexts(page: Page, button: Locator): Promise<void> {
    const saved = page.waitForResponse(
        (response) => response.url().includes('/admin/texts/system') && response.request().method() === 'PUT',
    );
    await button.click();
    await saved;
    await waitUntilSettled(page);
}

/** The filter card of a list screen starts folded: open it with the Filters button when it is closed. */
async function openFilters(page: Page): Promise<void> {
    const toggle = page.getByRole('button', { name: /^Filters/ });
    if ((await toggle.getAttribute('aria-expanded')) === 'false') {
        await toggle.click();
    }
}

/** Set the Translations filters (each one given) and apply them. */
async function filterTranslations(
    page: Page,
    filters: { language?: RegExp; kind?: string; status?: 'Missing' | 'All' },
): Promise<void> {
    await openFilters(page);
    if (filters.language) {
        await page.getByRole('combobox', { name: 'Language', exact: true }).click();
        await page.getByRole('option', { name: filters.language }).click();
    }
    if (filters.kind) {
        await page.getByTestId('filter-kind').click();
        await page.getByRole('option', { name: filters.kind, exact: true }).click();
    }
    if (filters.status) {
        await page.getByRole('combobox', { name: 'Status', exact: true }).click();
        await page.getByRole('option', { name: filters.status, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Apply Filters' }).click();
    await waitUntilSettled(page);
}

test.describe('golden: system texts', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the system texts E2E.');
    test.describe.configure({ mode: 'serial' });

    test('an admin overrides a built-in text in German and resets it', async ({ page }) => {
        const shots = pageShots(page);
        await signInAdmin(page);
        await openSystemTexts(page);
        for (const area of ['server', 'web', 'mobile', 'mail']) {
            await expect(page.getByTestId(`system-texts-area-${area}`)).toBeVisible();
        }
        await takeBoth(shots, 'system-texts', 'grouped-by-area');

        await search(page, SHIPPED_ENGLISH_ONLY);
        const item = entry(page, SHIPPED_ENGLISH_ONLY);
        await editIn(page, 'en-GB');
        await expect(item.getByTestId('system-text-source')).toHaveText(/Built-in/);
        await takeBoth(shots, 'system-texts', 'english-shipped');

        await editIn(page, 'de-CH');
        await expect(item.getByTestId('system-text-source')).toHaveText(/^Inherited from|^Built-in English$/);
        await takeBoth(shots, 'system-texts', 'german-inherited');

        await item.getByRole('textbox', { name: SHIPPED_ENGLISH_ONLY }).fill(GERMAN_OVERRIDE);
        await expect(item.getByTestId('system-text-source')).toHaveText('Not saved');
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(item.getByTestId('system-text-source')).toHaveText('Changed');
        await expect(item.getByRole('textbox', { name: SHIPPED_ENGLISH_ONLY })).toHaveValue(GERMAN_OVERRIDE);
        await takeBoth(shots, 'system-texts', 'german-override');

        await item.getByRole('button', { name: `Reset ${SHIPPED_ENGLISH_ONLY} to built-in` }).click();
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(item.getByTestId('system-text-source')).toHaveText(/^Inherited from|^Built-in English$/);
        await expect(item.getByRole('textbox', { name: SHIPPED_ENGLISH_ONLY })).toHaveValue('');
        await takeBoth(shots, 'system-texts', 'after-reset');

        await search(page, LONG_TEXT);
        await expect(entry(page, LONG_TEXT)).toBeVisible();
        await expect(entry(page, LONG_TEXT).getByText('Must keep: {{system.special.activation_link}}')).toBeVisible();
        await takeBoth(shots, 'system-texts', 'long-text');
    });

    test('an admin sees the history and a stale save is refused', async ({ page, browser }) => {
        const shots = pageShots(page);
        const id = runId('stale');
        const key = 'mail.confirm.subject';
        const startedAt = Math.floor(Date.now() / 1000) * 1000;
        await signInAdmin(page);
        await openSystemTexts(page);
        await search(page, key);
        await editIn(page, 'en-GB');
        const item = entry(page, key);
        const input = item.getByRole('textbox').first();
        await input.fill(`Please confirm your account (${id} first)`);
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(item.getByTestId('system-text-source')).toHaveText('Changed');

        const historyRead = page.waitForResponse(
            (response) => response.url().includes('/admin/texts/system/history') && response.request().method() === 'GET',
        );
        await page.getByRole('button', { name: 'History of system texts' }).click();
        const history = (await (await historyRead).json()) as { data: { items: Array<{ created_at: string }> } };
        expect(history.data.items.length).toBeGreaterThan(0);
        expect(Date.parse(history.data.items[0].created_at)).toBeGreaterThanOrEqual(startedAt);
        const modal = page.getByTestId('revision-history-modal');
        await expect(modal.getByTestId('revision-row').first()).toBeVisible();
        await takeBoth(shots, 'system-texts', 'history');
        await page.getByRole('button').filter({ hasText: /^Close$/ }).click();
        await expect(modal).toBeHidden();

        const otherText = `Please confirm your account (${id} other tab)`;
        const context = await browser.newContext({ baseURL: page.url().replace(/\/admin\/.*$/, '') });
        try {
            const other = await context.newPage();
            await signInAdmin(other);
            await openSystemTexts(other);
            await search(other, key);
            await editIn(other, 'en-GB');
            await entry(other, key).getByRole('textbox').first().fill(otherText);
            await saveTexts(other, other.getByRole('button', { name: 'Save 1 change' }));
            await expect(entry(other, key).getByTestId('system-text-source')).toHaveText('Changed');
        } finally {
            await context.close();
        }

        await input.fill(`Please confirm your account (${id} second)`);
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(page.getByRole('alert').filter({ hasText: 'Someone else changed these texts since you opened them.' })).toBeVisible();
        await expect(input).toHaveValue(`Please confirm your account (${id} second)`);
        await takeBoth(shots, 'system-texts', 'conflict');

        await page.getByRole('button', { name: 'Reload texts' }).click();
        await expect(input).toHaveValue(otherText);
        await expect(page.getByRole('button', { name: 'Reload texts' })).toHaveCount(0);
        await takeBoth(shots, 'system-texts', 'reloaded');

        await item.getByRole('button', { name: /to built-in$/ }).click();
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(item.getByTestId('system-text-source')).not.toHaveText('Changed');
    });

    test('a reader without admin.text.update sees the texts read only', async ({ page }) => {
        const shots = pageShots(page);
        await signInTextReader(page);
        await openSystemTexts(page);
        await expect(page.getByText('You may read the system texts; changing them needs the right to update system texts.')).toBeVisible();
        await expect(page.getByRole('button', { name: /^Save/ })).toHaveCount(0);

        await search(page, SHIPPED_ENGLISH_ONLY);
        const item = entry(page, SHIPPED_ENGLISH_ONLY);
        await expect(item.getByRole('textbox', { name: SHIPPED_ENGLISH_ONLY })).toBeDisabled();
        await expect(item.getByRole('button', { name: /to built-in$/ })).toHaveCount(0);
        await takeBoth(shots, 'system-texts', 'read-only');
    });

    test('the configuration editor shows the mail texts in place and refuses a body without its link', async ({ page }) => {
        const shots = pageShots(page);
        await signInAdmin(page);
        await page.goto('/admin/pages/sh-mail-config');
        const panel = page.getByTestId('config-system-texts');
        await expect(panel.getByRole('heading', { name: 'Mail texts' })).toBeVisible({ timeout: 30_000 });
        await waitUntilSettled(page);
        const confirm = panel.getByTestId('config-text-group-mail.confirm.');
        await editIn(panel, 'en-GB');
        await confirm.scrollIntoViewIfNeeded();
        await shots.take('config-mail-texts', 'desktop', 'english');

        await editIn(panel, 'de-CH');
        const subject = entry(page, 'mail.confirm.subject');
        await subject.getByRole('textbox').first().fill('Bitte bestätigen Sie Ihr QA-Konto');
        await saveTexts(page, panel.getByRole('button', { name: 'Save texts' }));
        await expect(subject.getByTestId('system-text-source')).toHaveText('Changed');
        await shots.take('config-mail-texts', 'desktop', 'german-override');

        const body = entry(page, 'mail.confirm.body');
        const editor = body.getByRole('textbox').first();
        await editor.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.type('Bitte bestätigen Sie Ihr Konto.');
        await saveTexts(page, panel.getByRole('button', { name: 'Save texts' }));
        await expect(body.getByTestId('text-entry-error')).toContainText('system.special.activation_link');
        await body.scrollIntoViewIfNeeded();
        await shots.take('config-mail-texts', 'desktop', 'body-without-link-refused');

        await body.getByRole('button', { name: /to built-in$/ }).click();
        await subject.getByRole('button', { name: /to built-in$/ }).click();
        await saveTexts(page, panel.getByRole('button', { name: 'Save texts' }));
        await expect(subject.getByTestId('system-text-source')).not.toHaveText('Changed');

        await page.goto('/admin/pages/sh-mobile-config');
        const mobile = page.getByTestId('config-system-texts');
        await expect(mobile.getByRole('heading', { name: 'Mobile app texts' })).toBeVisible({ timeout: 30_000 });
        await expect(mobile.getByTestId('config-text-group-mobile.update_required.').getByRole('textbox')).toHaveCount(5);
        await expect(mobile.getByTestId('config-text-group-mobile.update_available.').getByRole('textbox')).toHaveCount(4);
        await shots.take('config-mobile-texts', 'desktop', 'english');
    });

    test('the Translations screen lists every kind and a restricted editor sees only system and global units', async ({ page, browser }) => {
        const shots = pageShots(page);
        await signInAdmin(page);
        await page.goto('/admin/translations');
        await waitUntilSettled(page);
        await openFilters(page);
        await expect(page.getByTestId('filter-kind')).toBeVisible({ timeout: 30_000 });
        await filterTranslations(page, { status: 'All' });
        await expect(page.getByTestId('translation-entry-list')).toBeVisible();
        await shots.take('translations', 'desktop', 'all-kinds');

        await page.getByTestId('filter-kind').click();
        for (const kind of ['Sections', 'Menus', 'System texts', 'Global values']) {
            await expect(page.getByRole('option', { name: kind, exact: true })).toBeVisible();
        }
        await page.keyboard.press('Escape');
        await filterTranslations(page, { kind: 'Sections', status: 'All' });
        await expect(page.getByTestId('translation-entry-list')).toBeVisible();
        await shots.take('translations', 'desktop', 'sections-units');
        // The QA menus link pages without labels of their own, so the Menus kind has no unit there
        await filterTranslations(page, { kind: 'Menus', status: 'All' });
        await shots.take('translations', 'desktop', 'menus-units');
        await filterTranslations(page, { language: /: system and global texts$/, kind: 'System texts', status: 'All' });
        await expect(page.getByTestId('translation-entry-list')).toBeVisible();
        await page.getByTestId('translation-entry-list').getByRole('button').first().click();
        await expect(page.getByTestId('translation-save-and-next')).toBeVisible();
        await shots.take('translations', 'desktop', 'system-text-in-default-language');

        const context = await browser.newContext({ baseURL: page.url().replace(/\/admin\/.*$/, '') });
        const reader = await context.newPage();
        const readerShots = pageShots(reader);
        try {
            await signInTextReader(reader);
            await reader.goto('/admin/translations');
            await waitUntilSettled(reader);
            await openFilters(reader);
            await expect(reader.getByTestId('filter-kind')).toBeVisible({ timeout: 30_000 });
            await filterTranslations(reader, { language: /: system and global texts$/, status: 'All' });
            await expect(reader.getByTestId('translation-entry-list')).toBeVisible();
            await expect(reader.getByRole('button', { name: 'Import' })).toHaveCount(0);
            await readerShots.take('translations', 'desktop', 'restricted-editor');
        } finally {
            await context.close();
        }
    });
});
