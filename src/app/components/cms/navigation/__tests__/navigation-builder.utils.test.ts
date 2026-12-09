/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';

import type { IAdminNavigationMenuItem } from '../../../../../api/admin/navigation.api';
import type { IAdminPage } from '../../../../../types/responses/admin/admin.types';

import {
    isNavigationTab,
    isMobileMenuKey,
    menuPlatformForKey,
    navigationTabFromSearchParam,
} from '../navigation-builder.constants';
import {
    buildChildDropPayload,
    buildSiblingReorderPayload,
    buildSiblingStepPayload,
    formatPageRoutePath,
    getDirectCmsChildPages,
    getMenuItemDisplay,
    getPageEditorPath,
    getPageKeyword,
    getPresetGaps,
    getPublicMenuExclusionReason,
    getRootItemLimitState,
    menuIconForItem,
    nestStoredMenuItems,
} from '../navigation-builder.utils';

function makeItem(overrides: Partial<IAdminNavigationMenuItem> & { id: number }): IAdminNavigationMenuItem {
    return {
        parent_item_id: null,
        item_type: 'page',
        page_id: null,
        external_url: null,
        icon: null,
        mobile_icon: null,
        label: null,
        position: 10,
        layer: null,
        is_active: true,
        ...overrides,
    };
}

describe('navigation-builder.constants', () => {
    it('accepts menu keys and settings as tabs', () => {
        expect(isNavigationTab('web_header')).toBe(true);
        expect(isNavigationTab('settings')).toBe(true);
        expect(isNavigationTab('unknown')).toBe(false);
    });

    it('falls back to web_header for invalid menu params', () => {
        expect(navigationTabFromSearchParam(null)).toBe('web_header');
        expect(navigationTabFromSearchParam('settings')).toBe('settings');
        expect(navigationTabFromSearchParam('not-a-menu')).toBe('web_header');
    });

    it('detects mobile menu keys', () => {
        expect(isMobileMenuKey('mobile_drawer')).toBe(true);
        expect(isMobileMenuKey('mobile_bottom_tabs')).toBe(true);
        expect(isMobileMenuKey('web_header')).toBe(false);
        expect(menuPlatformForKey('web_footer')).toBe('web');
        expect(menuPlatformForKey('mobile_drawer')).toBe('mobile');
    });
});

describe('navigation-builder.utils', () => {
    const pages: IAdminPage[] = [
        {
            id_pages: 1,
            keyword: 'parent',
            url: 'parent',
            id_parent_page: null,
            is_headless: false,
            is_open_access: false,
            id_page_access_types: 1,
            id_page_types: 1,
            is_system: false,
            is_settings: false,
            crud: 15,
            menu_eligible: true,
        },
        {
            id_pages: 2,
            keyword: 'home',
            url: 'home',
            id_parent_page: 1,
            is_headless: false,
            is_open_access: false,
            id_page_access_types: 1,
            id_page_types: 1,
            is_system: false,
            is_settings: false,
            crud: 15,
            menu_eligible: true,
        },
    ];

    const pageById = new Map(pages.map((page) => [page.id_pages, page]));
    const resolvedLabels = new Map<number, string>([[9, 'Projekt Name']]);

    it('uses resolved labels for group headings', () => {
        const item = makeItem({ id: 9, item_type: 'group' });
        expect(getMenuItemDisplay(item, pageById, resolvedLabels).primary).toBe('Projekt Name');
    });

    it('shows page keywords instead of raw ids', () => {
        const item = makeItem({ id: 1, page_id: 2 });

        expect(getMenuItemDisplay(item, pageById, resolvedLabels)).toEqual({
            primary: 'home',
            secondary: '/home',
        });
        expect(getPageKeyword(pageById, 2)).toBe('home');
        expect(getPageKeyword(pageById, 99)).toBe('Page #99');
        expect(getPageEditorPath(pageById, 2)).toBe('/admin/pages/home');
        expect(getPageEditorPath(pageById, null)).toBeNull();

        const iconItem = makeItem({ id: 1, page_id: 2, position: 0, icon: 'home', mobile_icon: 'House' });
        expect(menuIconForItem(iconItem, 'web_header')).toBe('home');
        expect(menuIconForItem(iconItem, 'mobile_drawer')).toBe('House');
    });

    it('lists direct CMS child pages in stable order', () => {
        expect(getDirectCmsChildPages(pages, 1).map((page) => page.id_pages)).toEqual([2]);
        expect(getDirectCmsChildPages(pages, 2)).toEqual([]);
    });

    it('builds sibling reorder payloads for top and bottom drops', () => {
        const items: IAdminNavigationMenuItem[] = [
            makeItem({ id: 1, page_id: 2, position: 10 }),
            makeItem({ id: 2, page_id: 3, position: 20 }),
        ];

        const movedBelow = buildSiblingReorderPayload(items, 1, 2, 'bottom');
        expect(movedBelow.map((row) => row.item_id)).toEqual([2, 1]);

        const movedAbove = buildSiblingReorderPayload(items, 2, 1, 'top');
        expect(movedAbove.map((row) => row.item_id)).toEqual([2, 1]);
    });

    it('builds sibling step payloads for up and down moves', () => {
        const items: IAdminNavigationMenuItem[] = [
            makeItem({ id: 1, page_id: 2, position: 10 }),
            makeItem({ id: 2, page_id: 3, position: 20 }),
        ];

        expect(buildSiblingStepPayload(items, 1, 'up')).toEqual([]);
        expect(buildSiblingStepPayload(items, 2, 'down')).toEqual([]);
        expect(buildSiblingStepPayload(items, 2, 'up').map((row) => row.item_id)).toEqual([2, 1]);
        expect(buildSiblingStepPayload(items, 1, 'down').map((row) => row.item_id)).toEqual([2, 1]);
    });

    it('keeps step moves within the same header layer when sameLayerOnly is set', () => {
        const items: IAdminNavigationMenuItem[] = [
            makeItem({ id: 1, page_id: 2, position: 10, layer: 'top' }),
            makeItem({ id: 2, page_id: 3, position: 20 }),
            makeItem({ id: 3, page_id: 4, position: 30 }),
        ];

        // Item 2 is the first item of the main layer: no upward move possible.
        expect(buildSiblingStepPayload(items, 2, 'up', true)).toEqual([]);
        // Within the main layer items 2 and 3 swap normally.
        expect(buildSiblingStepPayload(items, 3, 'up', true).map((row) => row.item_id)).toEqual([3, 2]);
        // Without the layer filter, item 2 can step above the top-layer item.
        expect(buildSiblingStepPayload(items, 2, 'up', false).map((row) => row.item_id)).toEqual([2, 1, 3]);
    });

    it('formats page routes without double slashes', () => {
        expect(formatPageRoutePath('/test')).toBe('/test');
        expect(formatPageRoutePath('test')).toBe('/test');
        expect(formatPageRoutePath('//test')).toBe('//test');
    });

    it('renders orphaned items at the root when their parent is missing', () => {
        const items: IAdminNavigationMenuItem[] = [
            makeItem({ id: 1, page_id: 2, position: 10 }),
            makeItem({ id: 2, parent_item_id: 99, page_id: 3, position: 20 }),
        ];

        const nested = nestStoredMenuItems(items);
        expect(nested.map((row) => row.id)).toEqual([1, 2]);
        expect(nested[1]?.orphaned).toBe(true);
    });

    it('builds child drop payloads when nesting under a parent item', () => {
        const items: IAdminNavigationMenuItem[] = [
            makeItem({ id: 1, page_id: 10, position: 10 }),
            makeItem({ id: 2, page_id: 20, position: 20 }),
        ];

        const payload = buildChildDropPayload(items, 2, 1);
        expect(payload.find((row) => row.item_id === 2)).toEqual({
            item_id: 2,
            position: 10,
            parent_item_id: 1,
        });
    });
});

describe('getPublicMenuExclusionReason', () => {
    it('renders the wording for each backend reason code', () => {
        expect(
            getPublicMenuExclusionReason(
                makeItem({ id: 1, page_id: 7, public_visibility: { rendered: false, reason: 'headless' } }),
            ),
        ).toMatch(/headless/i);

        expect(
            getPublicMenuExclusionReason(
                makeItem({ id: 2, page_id: 8, public_visibility: { rendered: false, reason: 'page_type_excluded' } }),
            ),
        ).toMatch(/system page type/i);

        expect(
            getPublicMenuExclusionReason(
                makeItem({ id: 3, page_id: 9, public_visibility: { rendered: false, reason: 'page_not_accessible' } }),
            ),
        ).toMatch(/without access/i);
    });

    it('stays silent when the backend says the item renders', () => {
        expect(
            getPublicMenuExclusionReason(
                makeItem({ id: 4, page_id: 10, public_visibility: { rendered: true, reason: null } }),
            ),
        ).toBeNull();
    });

    it('stays silent when the backend omits public_visibility', () => {
        expect(getPublicMenuExclusionReason(makeItem({ id: 5, page_id: 11 }))).toBeNull();
        expect(getPublicMenuExclusionReason(makeItem({ id: 6, item_type: 'group' }))).toBeNull();
    });

    it('ignores an unrecognised reason code rather than rendering a blank badge', () => {
        // Simulates a newer backend adding a code this build does not know.
        const forwardCompatible = {
            ...makeItem({ id: 7, page_id: 12 }),
            public_visibility: { rendered: false, reason: 'some_future_code' },
        } as unknown as Parameters<typeof getPublicMenuExclusionReason>[0];

        expect(getPublicMenuExclusionReason(forwardCompatible)).toBeNull();
    });
});

describe('getPresetGaps', () => {
    const root = (over = {}) => makeItem({ id: 1, page_id: 5, parent_item_id: null, ...over });
    const child = (over = {}) => makeItem({ id: 2, page_id: 6, parent_item_id: 1, ...over });

    it('flags a childless root under panel presets, since it renders as Simple', () => {
        for (const preset of ['dropdown', 'mega-menu', 'double-dropdown', 'double-mega-menu']) {
            const labels = getPresetGaps(root(), preset, 0).map((g) => g.label);
            expect(labels).toContain('No children');
        }
    });

    it('stays quiet about children for simple and tabs, which open no panel', () => {
        expect(getPresetGaps(root(), 'simple', 0)).toEqual([]);
        expect(getPresetGaps(root(), 'tabs', 0)).toEqual([]);
    });

    it('does not flag a root that already has children', () => {
        expect(getPresetGaps(root(), 'dropdown', 3).map((g) => g.label)).not.toContain('No children');
    });

    it('flags missing icon and description on mega-menu cells', () => {
        const labels = getPresetGaps(child(), 'mega-menu', 0).map((g) => g.label);
        expect(labels).toEqual(expect.arrayContaining(['No icon', 'No description']));
    });

    it('flags icon and description on dropdown rows, which render both', () => {
        for (const preset of ['dropdown', 'double-dropdown']) {
            const labels = getPresetGaps(child(), preset, 0).map((g) => g.label);
            expect(labels).toEqual(expect.arrayContaining(['No icon', 'No description']));
        }
    });

    it('clears once the item supplies icon and description', () => {
        const filled = child({
            icon: 'users',
            translations: [{ language_id: 1, label: 'Team', description: 'Meet the team' }],
        });
        expect(getPresetGaps(filled, 'mega-menu', 0, 1)).toEqual([]);
    });

    it('scopes descriptions to the active language', () => {
        const deOnly = child({
            icon: 'users',
            translations: [{ language_id: 2, label: 'Team', description: 'Das Team' }],
        });
        expect(getPresetGaps(deOnly, 'mega-menu', 0, 1).map((g) => g.label)).toEqual(['No description']);
    });

    it('ignores external links and separators', () => {
        expect(getPresetGaps(makeItem({ id: 9, item_type: 'external_url' }), 'mega-menu', 0)).toEqual([]);
    });
});

describe('menu_eligible page filtering', () => {
    const page = (over: Partial<IAdminPage> & { id_pages: number }): IAdminPage => ({
        keyword: 'p', url: 'p', id_parent_page: null, is_headless: false,
        is_open_access: false, id_page_access_types: 1, id_page_types: 2,
        is_system: false, is_settings: false, crud: 15, menu_eligible: true, ...over,
    });
    // Mirrors the picker predicate in NavigationItemModals.
    const eligible = (p: IAdminPage) => p.menu_eligible;

    it('drops pages the backend marks ineligible', () => {
        expect(eligible(page({ id_pages: 1, menu_eligible: false }))).toBe(false);
        expect(eligible(page({ id_pages: 2, menu_eligible: true }))).toBe(true);
    });

    it('keeps headless pages, whose flag an author can still untick', () => {
        expect(eligible(page({ id_pages: 3, is_headless: true, menu_eligible: true }))).toBe(true);
    });

    it('keeps pages with menu_eligible=true', () => {
        expect(eligible(page({ id_pages: 4, menu_eligible: true }))).toBe(true);
    });
});

describe('getPresetGaps across menus', () => {
    const root = (over = {}) => makeItem({ id: 1, page_id: 5, parent_item_id: null, ...over });
    const child = (over = {}) => makeItem({ id: 2, page_id: 6, parent_item_id: 1, ...over });
    const labels = (...args: Parameters<typeof getPresetGaps>) =>
        getPresetGaps(...args).map((g) => g.label);

    describe('web_footer', () => {
        const withDesc = { translations: [{ language_id: 1, label: 'x', description: 'd' }] };

        it('stays silent when a columns link supplies both fields', () => {
            expect(labels(child({ icon: 'home', ...withDesc }), 'columns', 0, 1, 'web_footer')).toEqual([]);
        });

        it('flags empty fields in columns, matching the header wording', () => {
            expect(labels(child(), 'columns', 0, 1, 'web_footer'))
                .toEqual(['No icon', 'No description']);
        });

        it('flags a filled description the inline preset will not render', () => {
            expect(labels(child(withDesc), 'inline', 0, 1, 'web_footer')).toEqual(['Description not shown']);
            // Icons render inline, so an empty one is not worth flagging there.
            expect(labels(child({ icon: 'home' }), 'inline', 0, 1, 'web_footer')).toEqual([]);
        });

        it('flags children nested under a page, which build no column', () => {
            expect(labels(root({ icon: 'i', ...withDesc }), 'columns', 2, 1, 'web_footer'))
                .toEqual(['Children not shown']);
            // A group heading is exactly what does build a column.
            expect(labels(makeItem({ id: 3, item_type: 'group', parent_item_id: null }), 'columns', 2, 1, 'web_footer'))
                .not.toContain('Children not shown');
        });
    });

    describe('mobile menus', () => {
        it('flags a missing mobile icon in both mobile menus', () => {
            for (const key of ['mobile_drawer', 'mobile_bottom_tabs'] as const) {
                expect(labels(root(), '', 0, 1, key)).toContain('No mobile icon');
            }
        });

        it('flags an icon name outside the mobile icon set', () => {
            const gaps = getPresetGaps(root({ mobile_icon: 'Icon123' }), '', 0, 1, 'mobile_drawer');
            expect(gaps.map((g) => g.label)).toContain('Unknown mobile icon');
            // The tooltip names the offending value so it can be corrected.
            expect(gaps[0].reason).toContain('Icon123');
        });

        it('accepts a valid mobile icon', () => {
            expect(labels(root({ mobile_icon: 'House' }), '', 0, 1, 'mobile_drawer')).not.toContain('No mobile icon');
        });

        it('flags descriptions, which mobile never renders', () => {
            const withDesc = root({
                mobile_icon: 'House',
                translations: [{ language_id: 1, label: 'x', description: 'd' }],
            });
            expect(labels(withDesc, '', 0, 1, 'mobile_drawer')).toEqual(['Description not shown']);
        });

        it('tells the author that bottom-tab children become a top tab strip', () => {
            const gaps = getPresetGaps(root({ mobile_icon: 'House' }), '', 3, 1, 'mobile_bottom_tabs');
            expect(gaps.map((g) => g.label)).toContain('Children as top tabs');
            // The children are not lost, so the tag must not claim they are —
            // the mobile app renders them above the page content.
            expect(gaps.map((g) => g.label)).not.toContain('Children not shown');
            expect(gaps.find((g) => g.label === 'Children as top tabs')?.reason)
                .toMatch(/top of the screen/);
            // The drawer renders a tree, so nesting there is fine.
            expect(labels(root({ mobile_icon: 'House' }), '', 3, 1, 'mobile_drawer')).toEqual([]);
        });

        it('leaves a childless bottom tab untagged', () => {
            expect(labels(root({ mobile_icon: 'House' }), '', 0, 1, 'mobile_bottom_tabs')).toEqual([]);
        });
    });
});

describe('getRootItemLimitState', () => {
    const roots = (n: number) => Array.from({ length: n }, (_, i) => makeItem({ id: i + 1 }));

    it('treats an uncapped menu as always addable', () => {
        const state = getRootItemLimitState(roots(20), null);
        expect(state.limit).toBeNull();
        expect(state.atLimit).toBe(false);
        expect(state.overLimit).toBe(false);
        expect(state.blockedReason).toBeNull();
    });

    it('allows adding below the limit', () => {
        const state = getRootItemLimitState(roots(4), 5);
        expect(state.count).toBe(4);
        expect(state.atLimit).toBe(false);
        expect(state.blockedReason).toBeNull();
    });

    it('blocks a new root item once the limit is reached', () => {
        const state = getRootItemLimitState(roots(5), 5);
        expect(state.atLimit).toBe(true);
        // Exactly at the cap is "full", not "over" — the app still renders
        // every item, so the copy must not claim anything is being dropped.
        expect(state.overLimit).toBe(false);
        expect(state.blockedReason).toContain('at most 5 root items');
        expect(state.blockedReason).toContain('under an existing item');
        expect(state.blockedReason).toContain('raise Max root items');
    });

    it('still reports over-limit when the menu is past the cap', () => {
        const state = getRootItemLimitState(roots(7), 5);
        expect(state.atLimit).toBe(true);
        expect(state.overLimit).toBe(true);
    });

    it('counts only root items, so nesting is the way past a full menu', () => {
        const items = [
            ...roots(5),
            makeItem({ id: 90, parent_item_id: 1 }),
            makeItem({ id: 91, parent_item_id: 1 }),
        ];
        const state = getRootItemLimitState(items, 5);
        expect(state.count).toBe(5);
        expect(state.overLimit).toBe(false);
    });
});
