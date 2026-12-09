/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Journey: the site-header account menu (`AuthButton`).
 *
 * States: guest (Login); signed in as `qa.user` with the menu closed; menu open
 * (Profile, Log out). Pictures at desktop and phone when `SELFHELP_E2E_SHOTS` is set.
 */
import type { Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { expect, pageShots, SHOT_SIZES, shotName, test, type IPageShots, type TShotSize } from '../utils/shots';
import { qaEnv } from '../utils/env';
import fs from 'node:fs';
import path from 'node:path';

const env = qaEnv();

async function takeBoth(shots: IPageShots, state: string): Promise<void> {
    await shots.take('account-menu', 'desktop', state);
    await shots.take('account-menu', 'phone', state);
}

/**
 * Wait until the login page has finished its user-data read before signing in,
 * otherwise a late 401 can clear the fresh auth cookie (same trap as the auth
 * redirect journeys).
 */
async function signIn(page: Page): Promise<void> {
    await gotoLogin(page, env.loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, env.email, env.password, env.loginKeyword);
}

/**
 * Picture the open account menu at one size. `shots.take` resizes first and that
 * closes a Mantine Menu, so the size is set here, the menu is opened, then the
 * file is written with the same name rule as the helper.
 */
async function takeOpenMenu(page: Page, size: TShotSize): Promise<void> {
    await page.setViewportSize(SHOT_SIZES[size]);
    await waitUntilSettled(page);
    const menuTrigger = page.getByRole('button', { name: 'QA User' });
    await menuTrigger.click();
    await expect(page.getByRole('menuitem', { name: 'Profile' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /log ?out/i })).toBeVisible();
    const folder = process.env.SELFHELP_E2E_SHOTS;
    if (folder) {
        const file = path.join(folder, `${shotName('account-menu')}-${size}-${shotName('signed-in-menu-open')}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await page.screenshot({ path: file, fullPage: true, style: 'nextjs-portal { display: none !important; }' });
    }
    await page.keyboard.press('Escape');
}

test.describe('golden: account menu in the site header', () => {
    test('a guest sees Login in the header', async ({ page }) => {
        const shots = pageShots(page);
        await page.goto('/');
        await waitUntilSettled(page);
        await expect(page.getByRole('button', { name: 'Login' }).first()).toBeVisible();
        await takeBoth(shots, 'guest-login');
    });

    test('a signed-in user sees Profile and Log out in the account menu', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await page.goto('/');
        await waitUntilSettled(page);

        // The trigger's accessible name is the user's display name (`QA User`).
        // On phone the name text is hidden; the aria-label stays "QA User".
        const menuTrigger = page.getByRole('button', { name: 'QA User' });
        await expect(menuTrigger).toBeVisible({ timeout: 15_000 });
        await takeBoth(shots, 'signed-in-menu-closed');

        await takeOpenMenu(page, 'desktop');
        await takeOpenMenu(page, 'phone');
    });
});
