/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Each CMS-app template defines its inputs once: the CMS list (`entry-form-list`) is the form —
 * its direct input children are the form body (list-as-form). No nested `form-record` / `form-log`,
 * and no separate form page (the old model kept one "Add new" page shown in a modal). The list
 * draws the dialog and names the mode itself ("Add ..." / "Edit ..."). Public pages only read the
 * same table (`data-view`, `entry-record`), so the inputs are never defined twice.
 */
interface IBundleSection {
    section_name?: string;
    style_name: string;
    /** One value per property (a structured one as a list or an object). */
    properties?: Record<string, unknown>;
    /** Text key -> locale -> text. */
    texts?: Record<string, Record<string, string | null>>;
    children?: IBundleSection[];
}

interface IBundlePage {
    keyword: string;
    cms_app_role?: string;
    properties?: Record<string, unknown>;
    sections?: IBundleSection[];
}

const DIR = join(process.cwd(), 'examples', 'cms-in-cms');
const bundles = readdirSync(DIR).filter((f) => f.endsWith('.bundle.json'));

/** Direct form body styles that sit under an entry-form-list (list-as-form). */
const LIST_INPUT_STYLE =
    /^(text-input|textarea|select|file-input|radio|checkbox|slider|datepicker|markdown-input)/;

function flatten(sections: IBundleSection[] | undefined): IBundleSection[] {
    return (sections ?? []).flatMap((section) => [section, ...flatten(section.children)]);
}

function stylesOf(page: IBundlePage): string[] {
    return flatten(page.sections).map((section) => section.style_name);
}

function entryFormListOf(page: IBundlePage): IBundleSection | undefined {
    return flatten(page.sections).find((section) => section.style_name === 'entry-form-list');
}

describe('CMS app template forms', () => {
    it.each(bundles)('%s: the CMS list owns the one inline form and no page is a separate form page', (file) => {
        const { pages } = JSON.parse(readFileSync(join(DIR, file), 'utf8')) as { pages: IBundlePage[] };

        expect(
            pages.filter((page) => page.properties !== undefined && 'open_in_modal' in page.properties),
            'no separate form page',
        ).toEqual([]);

        const lists = pages.filter((page) => stylesOf(page).includes('entry-form-list'));
        expect(lists.map((page) => page.cms_app_role), 'one CMS list').toEqual(['cms_list']);

        const list = entryFormListOf(lists[0]);
        expect(list, 'CMS list page has an entry-form-list').toBeDefined();

        const nestedForms = flatten(list!.children).filter((section) =>
            /^(form-record|form-log|entry-form-list)$/.test(section.style_name),
        );
        expect(nestedForms, 'no nested form under the list').toEqual([]);

        const directInputs = (list!.children ?? []).filter((section) => LIST_INPUT_STYLE.test(section.style_name));
        expect(directInputs.length, 'the list holds its inputs directly').toBeGreaterThan(0);
    });

    it.each(bundles)('%s: public pages read the table and define no input', (file) => {
        const { pages } = JSON.parse(readFileSync(join(DIR, file), 'utf8')) as { pages: IBundlePage[] };
        const publicPages = pages.filter((page) => page.cms_app_role !== 'cms_list');

        expect(publicPages.length, 'the template has a public page').toBeGreaterThan(0);
        for (const page of publicPages) {
            const inputs = stylesOf(page).filter((style) => /^(form-|text-input|textarea|select|file-input|radio|checkbox|slider)/.test(style));
            expect(inputs, `${page.keyword} defines no input`).toEqual([]);
        }
    });

    // A data view with the layout `custom` draws its child sections once per record. The template can only
    // use what the view projects, so every token has to be a column, a label of a column, or a system value.
    const SYSTEM_TOKENS = new Set(['record_id', 'entry_date']);
    const TOKEN = /\{\{\s*([^{}]+?)\s*\}\}/g;

    function dataViewsOf(page: IBundlePage): IBundleSection[] {
        return flatten(page.sections).filter((section) => section.style_name === 'data-view');
    }

    function propertyValue(section: IBundleSection, name: string): string {
        const value = section.properties?.[name];
        return typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value);
    }

    function tokensOf(sections: IBundleSection[]): string[] {
        const tokens: string[] = [];
        for (const section of flatten(sections)) {
            const contents = [
                ...Object.values(section.texts ?? {}).flatMap((translations) => Object.values(translations)),
                ...Object.keys(section.properties ?? {}).map((name) => propertyValue(section, name)),
            ];
            for (const content of contents) {
                for (const match of (content ?? '').matchAll(TOKEN)) tokens.push(match[1]);
            }
        }
        return tokens;
    }

    const customViews = bundles.flatMap((file) => {
        const { pages } = JSON.parse(readFileSync(join(DIR, file), 'utf8')) as { pages: IBundlePage[] };
        return pages.flatMap((page) => dataViewsOf(page).filter((view) => propertyValue(view, 'list_layout') === 'custom').map((view) => ({ file, view })));
    });

    it('the events, the contact directory and the testimonials are data views with a record template', () => {
        expect(customViews.map(({ file }) => file).sort()).toEqual([
            'contact-directory.bundle.json',
            'events.bundle.json',
            'testimonials.bundle.json',
        ]);
    });

    it.each(customViews)('$file: the record template holds sections, no form or list, and the holder has classes', ({ view }) => {
        const children = view.children ?? [];
        expect(children.length, 'the template has a root section').toBeGreaterThan(0);
        expect(propertyValue(view, 'list_row_css').trim(), 'the element that holds the records is a responsive grid').toMatch(/grid-cols-1/);
        expect(
            flatten(children).filter((section) => /^(entry-|data-view|form-)/.test(section.style_name)),
            'a record template draws a record, not another list or form',
        ).toEqual([]);
    });

    it.each(customViews)('$file: every token of the record template is a column of the view', ({ view }) => {
        const columns = new Set((JSON.parse(propertyValue(view, 'list_columns')) as Array<{ field: string }>).map((column) => column.field));
        const known = (token: string): boolean => SYSTEM_TOKENS.has(token) || columns.has(token) || (token.startsWith('_') && token.endsWith('_label') && columns.has(token.slice(1, -6)));

        const unknown = [...new Set(tokensOf(view.children ?? []))].filter((token) => !known(token));
        expect(unknown, 'tokens the view does not project').toEqual([]);
    });
});
