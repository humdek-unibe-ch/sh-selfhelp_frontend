/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Golden journey (web admin): the one text input of the section inspector.
 *
 * The author creates a page and adds three sections through the real page editor:
 *   - a `select` whose option labels are written in the default language (German on the QA install) and, in English,
 *     for one option only: the other shows the German label greyed (what an English visitor gets);
 *   - a `text` section: its rich-text field through the same input, the German text inherited in English;
 *   - an `image` section: the localized image source (`img_src`) through the asset picker of the same input.
 * One language switch of the inspector drives every text input of the section. The page is removed at the end.
 *
 * Requires a prepared QA stack and the admin persona.
 */
import type { BrowserContext, Locator, Page } from '@playwright/test';
import { qaEnv } from '../utils/env';
import { apiDelete, waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { expect, pageShots, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const admin = adminCreds();
const KEYWORD = `qa_e2e_text_input_${Date.now().toString(36)}`;
const SELECT_SECTION = 'qa-text-input-select';
const TEXT_SECTION = 'qa-text-input-text';
const IMAGE_SECTION = 'qa-text-input-image';

async function editIn(page: Page, language: 'Deutsch' | 'English'): Promise<void> {
    await page.getByRole('button', { name: new RegExp(`^Edit ${language}`) }).first().click();
}

function textEntry(page: Page, name: string): Locator {
    return page.getByTestId(`text-entry-${name}`);
}

async function addSection(page: Page, style: string, name: string): Promise<void> {
    await page.getByRole('button', { name: 'Add Section' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Search styles' }).fill(style);
    await dialog.getByText(style, { exact: true }).first().click();
    await dialog.getByRole('textbox', { name: 'Section Name (Optional)' }).fill(name);
    await dialog.getByRole('button', { name: 'Add Section' }).click();
    await expect(page.getByRole('heading', { level: 3, name })).toBeVisible({ timeout: 20_000 });
    await waitUntilSettled(page);
}

async function saveSection(page: Page): Promise<void> {
    const [response] = await Promise.all([
        page.waitForResponse((candidate) => candidate.request().method() === 'PUT' && /\/admin\/pages\/\d+\/sections\/\d+$/.test(candidate.url())),
        page.getByRole('button', { name: 'Save', exact: true }).first().click(),
    ]);
    expect(response.status(), `save the section: ${await response.text()}`).toBe(200);
    await waitUntilSettled(page);
}

async function createPage(page: Page): Promise<number> {
    await page.goto('/admin/pages');
    await page.getByRole('button', { name: /create page/i }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Keyword' }).fill(KEYWORD);
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('button', { name: 'Next' }).click();
    const [response] = await Promise.all([
        page.waitForResponse((candidate) => candidate.request().method() === 'POST' && /\/admin\/pages$/.test(candidate.url())),
        dialog.getByRole('button', { name: 'Create Page' }).click(),
    ]);
    expect(response.status(), 'create the page').toBe(201);
    const id = ((await response.json()) as { data?: { id?: number } }).data?.id;
    await page.waitForURL(`**/admin/pages/${KEYWORD}`);
    return id as number;
}

/** Type into the rich editor of a text input (a content-editable box). */
async function typeRich(entry: Locator, text: string): Promise<void> {
    const editor = entry.locator('[contenteditable="true"]').first();
    await editor.click();
    await editor.press('Control+A');
    await editor.pressSequentially(text);
}

test.describe('golden: the shared text input of the section inspector', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the text input E2E.');
    test.describe.configure({ mode: 'serial' });

    let context: BrowserContext;
    let page: Page;
    let pageId: number | null = null;

    test.beforeAll(async ({ browser }) => {
        context = await browser.newContext({ baseURL: qaEnv().baseUrl, locale: 'en-GB', viewport: { width: 1440, height: 900 } });
        page = await context.newPage();
        await gotoLogin(page, admin.loginKeyword);
        await waitUntilSettled(page);
        await submitLogin(page, admin.email, admin.password, admin.loginKeyword);
        await waitUntilSettled(page);
    });

    test.afterAll(async () => {
        try {
            if (pageId !== null) {
                await page.goto('/admin/pages');
                const removed = await apiDelete(page, `/api/admin/pages/${pageId}`, undefined);
                expect([200, 204, 404], `delete the page: ${JSON.stringify(removed.json)}`).toContain(removed.status);
            }
        } finally {
            await context.close();
        }
    });

    test('option labels per language, a rich text and a localized image through one input', async () => {
        test.setTimeout(240_000);
        const shots = pageShots(page);
        pageId = await createPage(page);

        // A select: two options, labelled in German; in English only the first
        await addSection(page, 'select', SELECT_SECTION);
        await editIn(page, 'Deutsch');
        for (const [index, code] of ['yes', 'no'].entries()) {
            const codeBox = page.getByRole('textbox', { name: `Option ${index + 1} code` });
            if ((await codeBox.count()) === 0) {
                await page.getByRole('button', { name: 'Add option' }).click();
            }
            await codeBox.fill(code);
        }
        await textEntry(page, 'option_0_label').getByRole('textbox').first().fill('Ja');
        await textEntry(page, 'option_1_label').getByRole('textbox').first().fill('Nein');
        await saveSection(page);
        await textEntry(page, 'option_0_label').scrollIntoViewIfNeeded();
        await shots.take('text-input', 'desktop', 'select-options-default-language');

        await editIn(page, 'English');
        await textEntry(page, 'option_0_label').getByRole('textbox').first().fill('Yes');
        await saveSection(page);
        await expect(textEntry(page, 'option_1_label').getByTestId('text-entry-inherited')).toContainText('“Nein”');
        await expect(textEntry(page, 'option_0_label').getByTestId('text-entry-inherited')).toHaveCount(0);
        await textEntry(page, 'option_1_label').scrollIntoViewIfNeeded();
        await shots.take('text-input', 'desktop', 'select-english-one-label-missing');

        // A rich text: written in German, inherited greyed in English
        await addSection(page, 'text', TEXT_SECTION);
        await editIn(page, 'Deutsch');
        await typeRich(textEntry(page, 'text'), 'Willkommen auf der Seite');
        await saveSection(page);
        await editIn(page, 'English');
        await expect(textEntry(page, 'text').getByTestId('text-entry-inherited')).toContainText('Willkommen auf der Seite');
        await textEntry(page, 'text').scrollIntoViewIfNeeded();
        await shots.take('text-input', 'desktop', 'rich-text-inherited');

        // A localized image: the image source is a text per language, chosen with the asset picker
        await addSection(page, 'image', IMAGE_SECTION);
        await editIn(page, 'English');
        await expect(textEntry(page, 'img_src')).toBeVisible();
        await textEntry(page, 'img_src').scrollIntoViewIfNeeded();
        await shots.take('text-input', 'desktop', 'localized-image');
    });
});
