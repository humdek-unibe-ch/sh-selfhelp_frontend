/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Journey: group page-access dialog (`AdvancedAclModal`).
 *
 * Makes its own `qa_` group, pictures: empty access; two pages with one granted;
 * after save and reopen. Removes the group at the end. Pictures at desktop and
 * phone when `SELFHELP_E2E_SHOTS` is set.
 */
import type { Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { BackendPersona, createGroup } from '../utils/liveSync';
import { runId } from '../utils/runId';
import { expect, pageShots, test, type IPageShots } from '../utils/shots';
import { adminCreds } from '../utils/targets';

async function takeBoth(shots: IPageShots, state: string): Promise<void> {
    await shots.take('group-page-access', 'desktop', state);
    await shots.take('group-page-access', 'phone', state);
}

async function signInAsAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await gotoLogin(page, admin.loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, admin.email, admin.password, admin.loginKeyword);
}

/** The filter card starts folded: open it before Search groups. */
async function openFilters(page: Page): Promise<void> {
    const toggle = page.getByRole('button', { name: /^Filters/ });
    if ((await toggle.getAttribute('aria-expanded')) === 'false') {
        await toggle.click();
    }
}

async function openPageAccess(page: Page, groupName: string): Promise<void> {
    await page.goto('/admin/groups');
    await waitUntilSettled(page);
    await openFilters(page);
    await page.getByLabel('Search groups').fill(groupName);
    await waitUntilSettled(page);
    const row = page.getByRole('row', { name: new RegExp(groupName) }).first();
    await expect(row).toBeVisible({ timeout: 15_000 });
    await row.getByRole('button', { name: /^Page access of / }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
}

test.describe('golden: group page access dialog', () => {
    test('page access can be set, saved and reopened', async ({ page }) => {
        const shots = pageShots(page);
        const admin = adminCreds();
        const groupName = runId('group_acl');
        const api = await BackendPersona.login(admin.email, admin.password);
        const groupId = await createGroup(api, groupName);

        try {
            await signInAsAdmin(page);
            await openPageAccess(page, groupName);

            // Empty access: dialog open, every "Can see" unchecked (modal hides the selected-count header).
            const dialog = page.getByRole('dialog');
            await expect(dialog.getByText(`Page access - ${groupName}`)).toBeVisible();
            const boxes = dialog.getByRole('checkbox', { name: /Can see /i });
            await expect(boxes.first()).toBeVisible({ timeout: 15_000 });
            await expect(boxes.first()).not.toBeChecked();
            await takeBoth(shots, 'no-page-yet');

            // Grant one page; leave a second visible page unchecked.
            const home = dialog.getByLabel('Can see home');
            const login = dialog.getByLabel('Can see login');
            await expect(home).toBeVisible();
            await expect(login).toBeVisible();
            await home.check();
            await expect(home).toBeChecked();
            await expect(login).not.toBeChecked();
            await takeBoth(shots, 'two-pages-one-granted');

            await page.getByRole('button', { name: 'Save page access' }).click();
            await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });

            await openPageAccess(page, groupName);
            await expect(page.getByRole('dialog').getByLabel('Can see home')).toBeChecked();
            await expect(page.getByRole('dialog').getByLabel('Can see login')).not.toBeChecked();
            await takeBoth(shots, 'after-save-and-reopen');
        } finally {
            await api.call('DELETE', `/admin/groups/${groupId}`).catch(() => undefined);
        }
    });
});
