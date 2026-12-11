/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/** The page comparison reads as sentences, section cards and texts per language, with the JSON diff folded away. */
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PageVersionComparison } from '../PageVersionComparison';
import { compareVersionStructures, summarizePageChanges } from '../pageVersionChanges';

const FIELD_INFO = {
    text: { text: { title: 'Text', type: 'markdown', translatable: true } },
    button: { open_in_new_tab: { title: 'Open in New Tab', type: 'checkbox', translatable: false } },
};

/** A stored section: the texts by language id, its properties by name, the five settings flat on it. */
function section(
    id: number, styleName: string, name: string, translations: Record<string, Record<string, string>> = {}, children: unknown[] = [],
    properties: Record<string, string> = {},
) {
    return {
        id, style_name: styleName, section_name: name, css: null, condition: null, data_config: null, children, properties,
        translations: Object.fromEntries(Object.entries(translations).map(([language, fields]) => [
            language, Object.fromEntries(Object.entries(fields).map(([field, content]) => [field, { content }])),
        ])),
    };
}

function render(older: unknown, newer: unknown) {
    const changes = compareVersionStructures(older, newer, { fieldInfo: FIELD_INFO, languageNames: { 1: 'German', 2: 'English' } });
    return renderWithProviders(
        <PageVersionComparison changes={changes} summary={summarizePageChanges(changes, 'Version 5')} olderJson={older} newerJson={newer} />,
    );
}

describe('PageVersionComparison', () => {
    const older = { page: { keyword: 'welcome', sections: [
        section(1, 'card', 'welcome', {}, [section(2, 'text', 'intro', { 1: { text: 'Hallo' }, 2: { text: 'Hello' } })]),
        section(9, 'image', 'logo'),
    ] } };
    const newer = { page: { keyword: 'welcome', sections: [
        section(1, 'card', 'welcome', {}, [
            section(2, 'text', 'intro', { 1: { text: 'Hallo zusammen' }, 2: { text: 'Hello' } }),
            section(3, 'button', 'save', {}, [], { open_in_new_tab: '1' }),
        ]),
    ] } };

    it('starts with plain sentences, then shows the sections with their place, style and a worded badge', () => {
        render(older, newer);

        const summary = screen.getByText('What changed').parentElement as HTMLElement;
        expect(within(summary).getByText('Version 5 added Button “save” to Card “welcome”.')).toBeInTheDocument();
        expect(within(summary).getByText('Version 5 removed Image “logo”.')).toBeInTheDocument();
        expect(within(summary).getByText('Version 5 changed the text of Text “intro” (German).')).toBeInTheDocument();

        const button = screen.getByText('Button “save”', { selector: 'p' }).closest('.mantine-Card-root') as HTMLElement;
        expect(within(button).getByText('Card “welcome” ›')).toBeInTheDocument();
        expect(within(button).getByText('Added')).toBeInTheDocument();
        const logo = screen.getByText('Image “logo”', { selector: 'p' }).closest('.mantine-Card-root') as HTMLElement;
        expect(within(logo).getByText('Removed')).toBeInTheDocument();
    });

    it('groups texts per language with the change as Before → After, the old text struck through', async () => {
        render(older, newer);

        const control = screen.getByRole('button', { name: /German/ });
        expect(control).toHaveTextContent('ChangedGerman1 text');
        await userEvent.click(control);

        const old = screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === 'Before: Hallo');
        expect(old).toHaveStyle({ textDecoration: 'line-through' });
        expect(screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === 'After: Hallo zusammen')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /English/ })).not.toBeInTheDocument();
    });

    it('says when two versions are the same and still offers the JSON as a folded line diff', async () => {
        render(older, older);

        expect(screen.getByText('These two versions are the same.')).toBeInTheDocument();
        await userEvent.click(screen.getByText('Technical details (JSON)'));
        const diff = screen.getByRole('region', { name: 'Changed lines of the page structure, older to newer' });
        expect(within(diff).getByRole('button', { name: /unchanged lines \(show\)/ })).toBeInTheDocument();
    });

    it('works the JSON diff out only when it is opened, removed lines with − and added ones with +', async () => {
        render(older, newer);

        expect(screen.queryByRole('region', { name: 'Changed lines of the page structure, older to newer' })).not.toBeInTheDocument();
        await userEvent.click(screen.getByText('Technical details (JSON)'));
        const diff = await screen.findByRole('region', { name: 'Changed lines of the page structure, older to newer' });
        const lines = [...diff.querySelectorAll('div > div')].map((line) => line.textContent ?? '');
        expect(lines.some((line) => line.startsWith('−') && line.includes('"Hallo"'))).toBe(true);
        expect(lines.some((line) => line.startsWith('+') && line.includes('"Hallo zusammen"'))).toBe(true);
    });

    it('marks every row of a language that mixes kinds, the added one green with a hidden "Added" label', async () => {
        const mixedOlder = { page: { sections: [section(2, 'text', 'intro', { 1: { text: 'Hallo' } }), section(4, 'text', 'note')] } };
        const mixedNewer = { page: { sections: [section(2, 'text', 'intro', { 1: { text: 'Hallo zusammen' } }), section(4, 'text', 'note', { 1: { text: 'Neu' } })] } };
        render(mixedOlder, mixedNewer);

        await userEvent.click(screen.getByRole('button', { name: /German/ }));
        const added = screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === 'Added: Neu');
        expect(added.parentElement?.getAttribute('style')).toContain('var(--mantine-color-green-filled)');
        const changed = screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === 'After: Hallo zusammen');
        expect(changed.closest('[style*="border-left"]')?.getAttribute('style')).toContain('var(--mantine-color-blue-filled)');
    });

    it('keeps the rows of a language that is only added plain: its header says it', async () => {
        const plainOlder = { page: { sections: [section(2, 'text', 'intro'), section(4, 'text', 'note')] } };
        const plainNewer = { page: { sections: [section(2, 'text', 'intro', { 2: { text: 'Hello' } }), section(4, 'text', 'note', { 2: { text: 'New' } })] } };
        render(plainOlder, plainNewer);

        const control = screen.getByRole('button', { name: /English/ });
        expect(control).toHaveTextContent('AddedEnglish2 texts');
        await userEvent.click(control);
        const panel = screen.getByText('Hello').closest('.mantine-Accordion-panel') as HTMLElement;
        expect(panel.innerHTML).not.toContain('-filled');
        expect(panel.textContent).not.toContain('Added:');
    });

    it('folds a big comparison: large section groups closed with their count, long field lists and long languages behind "Show more"', async () => {
        const sections = (texts: (i: number) => Record<string, Record<string, string>>, css: string) => ({
            page: { sections: [
                ...Array.from({ length: 12 }, (_, i): unknown => section(100 + i, 'text', `t${i}`, texts(i))),
                {
                    ...section(1, 'button', 'save', {}, [], { open_in_new_tab: css ? '1' : '0' }),
                    css, css_mobile: css, condition: css ? '{"==":[1,1]}' : null, data_config: css ? '[]' : null, section_name: css ? 'save-new' : 'save',
                },
            ] },
        });
        const older = sections((i) => ({ 1: { text: `Alt ${i}` } }), '');
        const newer = sections((i) => ({ 1: { text: `Neu ${i}` } }), 'p-4');
        const removedOnly = { page: { sections: [] } };
        render(older, newer);

        // 1 changed section: its group starts open; of its 6 setting changes 4 show, then "Show 2 more changes".
        await userEvent.click(screen.getByRole('button', { name: 'Show 2 more changes' }));
        expect(screen.getByText('Open in New Tab')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: /German/ }));
        // The panel is still opening (Mantine's transition), so look the button up by its text.
        await userEvent.click(screen.getByText('Show 4 more places'));
        expect(screen.getByText('Text “t11”')).toBeInTheDocument();

        render(older, removedOnly);
        const removed = screen.getByText('13 sections').closest('button');
        expect(removed).toHaveTextContent('Removed');
        expect(removed).toHaveAttribute('aria-expanded', 'false');
    });
});

