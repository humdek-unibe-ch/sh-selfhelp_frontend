/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/** A page version comparison speaks of sections, field titles and languages, not of JSON paths. */
import { describe, expect, it } from 'vitest';
import {
    compareVersionStructures,
    formatValue,
    htmlToText,
    humanizeFieldName,
    summarizePageChanges,
    type IPageCompareHelpers,
} from '../pageVersionChanges';
import { type TPageFieldInfo } from '../../../../../../types/responses/admin/page-version.types';

type TFields = Record<string, Record<string, string>>;

/**
 * A stored section: `fields` is language id => field => content (the texts), like a version's `translations`; the
 * properties of the section come with `extra.properties`, the five settings flat on the section.
 */
function section(id: number, styleName: string, name: string, fields: TFields = {}, children: unknown[] = [], extra: Record<string, unknown> = {}) {
    const translations: Record<string, Record<string, { content: string }>> = {};
    for (const [language, values] of Object.entries(fields)) {
        translations[language] = Object.fromEntries(Object.entries(values).map(([field, content]) => [field, { content }]));
    }
    return { id, style_name: styleName, section_name: name, css: null, condition: null, data_config: null, children, translations, ...extra };
}

function page(sections: unknown[], pageExtra: Record<string, unknown> = {}) {
    return { page: { id: 7, keyword: 'welcome', url: '/welcome', parent_page_id: null, is_headless: false, fields: [], sections, ...pageExtra } };
}

const FIELD_INFO: TPageFieldInfo = {
    text: { text: { title: 'Text', type: 'markdown', translatable: true }, size: { title: 'Size', type: 'select', translatable: false } },
    button: {
        label: { title: 'Label', type: 'markdown-inline', translatable: true },
        open_in_new_tab: { title: 'Open in New Tab', type: 'checkbox', translatable: false },
    },
    card: { title: { title: 'Title', type: 'markdown-inline', translatable: true } },
    image: { alt: { title: null, type: 'text', translatable: true } },
};

const helpers: IPageCompareHelpers = { fieldInfo: FIELD_INFO, languageNames: { 1: 'German', 2: 'English' } };

describe('compareVersionStructures', () => {
    it('reports two identical versions as having no changes', () => {
        const same = page([section(1, 'text', 'intro', { 1: { text: 'Hallo' } })]);
        const changes = compareVersionStructures(same, same, helpers);
        expect(changes.hasChanges).toBe(false);
        expect(changes.sections).toEqual([]);
        expect(changes.languages).toEqual([]);
    });

    it('lists an added section under its parent once, with the sections inside it counted, not listed', () => {
        const older = page([section(1, 'card', 'welcome', {}, [])]);
        const newer = page([section(1, 'card', 'welcome', {}, [
            section(2, 'text', 'note', {}, [section(3, 'button', 'save')]),
        ])]);

        const changes = compareVersionStructures(older, newer, helpers);

        expect(changes.sections).toEqual([
            expect.objectContaining({ heading: 'Text “note”', status: 'added', path: ['Card “welcome”'], nestedCount: 1 }),
        ]);
        expect(summarizePageChanges(changes, 'Version 5').sentences).toEqual(['Version 5 added Text “note” to Card “welcome”.']);
    });

    it('names a removed section and says when several were added to one parent', () => {
        const older = page([section(1, 'card', 'welcome'), section(9, 'image', 'logo')]);
        const newer = page([section(1, 'card', 'welcome', {}, [section(2, 'text', 'intro'), section(3, 'button', 'save')])]);

        const changes = compareVersionStructures(older, newer, helpers);

        expect(changes.sections.map((s) => [s.heading, s.status])).toEqual([
            ['Text “intro”', 'added'],
            ['Button “save”', 'added'],
            ['Image “logo”', 'removed'],
        ]);
        expect(summarizePageChanges(changes, 'Version 5').sentences).toEqual([
            'Version 5 added 2 sections to Card “welcome”: Text “intro” and Button “save”.',
            'Version 5 removed Image “logo”.',
        ]);
    });

    it('says a section moved into another section, and notes a new order of the sections on the page', () => {
        const older = page([section(1, 'card', 'a'), section(2, 'card', 'b'), section(3, 'text', 'intro')]);
        const newer = page([section(2, 'card', 'b'), section(1, 'card', 'a', {}, [section(3, 'text', 'intro')])]);

        const changes = compareVersionStructures(older, newer, helpers);

        expect(changes.sections).toEqual([
            expect.objectContaining({ heading: 'Text “intro”', status: 'unchanged', moved: 'Moved from the page into Card “a”' }),
        ]);
        expect(changes.notes).toEqual(['The order of the sections on the page changed.']);
        expect(summarizePageChanges(changes, 'Version 5').sentences).toEqual([
            'Version 5 moved Text “intro” into Card “a”.',
            'Version 5 changed the order of the sections on the page.',
        ]);
    });

    it('names a changed setting by its inspector title, shows a yes/no field as Yes/No, and falls back to a readable name', () => {
        const older = page([section(1, 'button', 'save', {}, [], { css: 'p-2', properties: { open_in_new_tab: '0', web_compact: '0' } })]);
        const newer = page([section(1, 'button', 'save', {}, [], { css: 'p-4 rounded', properties: { open_in_new_tab: '1', web_compact: '1' } })]);

        const [button] = compareVersionStructures(older, newer, helpers).sections;

        expect(button?.status).toBe('changed');
        expect(button?.changes.map((c) => [c.label, c.oldValue.text, c.newValue.text, c.newValue.kind])).toEqual([
            ['CSS classes', 'p-2', 'p-4 rounded', 'code'],
            ['Open in New Tab', 'No', 'Yes', 'text'],
            ['Compact (web)', '0', '1', 'text'],
        ]);
    });

    it('lists texts once per language, grouped by section, and never as a section setting', () => {
        const older = page([section(1, 'text', 'intro', { 1: { text: '<p>Hallo</p>' }, 2: { text: 'Hello' } })]);
        const newer = page([section(1, 'text', 'intro', { 1: { text: '<p>Hallo <b>alle</b></p>' }, 2: { text: 'Hello' } }), section(2, 'image', 'logo')]);
        const olderWithImage = page([...older.page.sections, section(2, 'image', 'logo')]);
        const newerWithAlt = page([newer.page.sections[0], section(2, 'image', 'logo', { 2: { alt: 'Our logo' } })]);

        const changes = compareVersionStructures(olderWithImage, newerWithAlt, helpers);

        expect(changes.sections).toEqual([]);
        expect(changes.languages.map((l) => [l.languageName, l.added, l.changed, l.removed])).toEqual([
            ['German', 0, 1, 0],
            ['English', 1, 0, 0],
        ]);
        expect(changes.languages[0]?.texts[0]).toMatchObject({
            place: 'Text “intro”', label: 'Text', kind: 'changed', oldValue: { text: 'Hallo' }, newValue: { text: 'Hallo alle' },
        });
        expect(changes.languages[1]?.texts[0]).toMatchObject({ place: 'Image “logo”', label: 'Alt', kind: 'added' });
        expect(summarizePageChanges(changes, 'Version 5').sentences).toEqual([
            'Version 5 changed the text of Text “intro” (German).',
            'Version 5 added the text of Image “logo” (English).',
        ]);
    });

    it('puts page settings in their own block and the page title per language with the texts', () => {
        const older = page([], { url: '/welcome', fields: { title: { 1: 'Willkommen' } }, properties: { open_in_modal: '0' } });
        const newer = page([], { url: '/hello', fields: { title: { 1: 'Hallo', 2: 'Hello' } }, properties: { open_in_modal: '1' } });

        const changes = compareVersionStructures(older, newer, helpers);

        expect(changes.page.map((c) => [c.label, c.oldValue.text, c.newValue.text])).toEqual([
            ['URL', '/welcome', '/hello'],
            ['Open in a modal', 'No', 'Yes'],
        ]);
        expect(changes.languages.map((l) => [l.languageName, l.texts[0]?.place, l.texts[0]?.label, l.texts[0]?.kind])).toEqual([
            ['German', 'Page', 'Title', 'changed'],
            ['English', 'Page', 'Title', 'added'],
        ]);
        expect(summarizePageChanges(changes, 'The draft').sentences).toEqual([
            "The draft changed the page's title (German and English).",
            "The draft changed the page's URL and open in a modal.",
        ]);
    });

    it('names a section by a short text when its name only repeats the style', () => {
        const older = page([section(1, 'text', '1794904888-text', { 1: { text: 'Willkommen bei uns' } }, [], { css: '' })]);
        const newer = page([section(1, 'text', '1794904888-text', { 1: { text: 'Willkommen bei uns' } }, [], { css: 'mt-4' })]);
        expect(compareVersionStructures(older, newer, helpers).sections[0]?.heading).toBe('Text “Willkommen bei uns”');
    });

    it('caps the summary and counts the rest', () => {
        const older = page([section(1, 'card', 'a'), section(2, 'image', 'logo')]);
        const newer = page([section(1, 'card', 'a', {}, [], { css: 'p-4' }), section(3, 'text', 'new')]);
        const changes = compareVersionStructures(older, newer, helpers);
        expect(summarizePageChanges(changes, 'Version 2', 1)).toEqual({ sentences: ['Version 2 added Text “new” to the page.'], more: 2 });
    });
});

describe('value formatting', () => {
    it('shows stored HTML as its text, without loading or running anything in it', () => {
        expect(htmlToText('<p><b>Bold</b><img src="x" onerror="window.__xss=1"><script>window.__xss=2</script> plain</p>')).toBe('Bold plain');
        expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
    });

    it('treats an empty paragraph as no text and shows long JSON settings compactly', () => {
        expect(formatValue('<p class="single-line-paragraph"></p>', 'markdown')).toEqual({ text: '(empty)', kind: 'empty' });
        expect(formatValue({ and: [{ '==': [1, 1] }] }, null, true)).toEqual({ text: '{"and":[{"==":[1,1]}]}', kind: 'code' });
    });

    it('names fields readably, with abbreviations in capitals and the platform last', () => {
        expect(humanizeFieldName('survey_js')).toBe('Survey JS');
        expect(humanizeFieldName('mobile_keyboard_type')).toBe('Keyboard type (mobile)');
    });
});
