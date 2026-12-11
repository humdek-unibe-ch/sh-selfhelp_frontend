/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * A big change between two real page versions is reported exactly: the
 * fixture holds versions "Bulk A" and "Bulk B" of the dev page
 * `bulk-version-comparing` (both `page_json`s and the `field_info` the compare
 * endpoint sends with `include_page_json=true`). Between them the page was
 * edited through the admin API only; the expectations below are that edit
 * log, so every real change must appear once, in the right place, and
 * nothing else may appear.
 *
 * The two page_jsons were recorded before the text store and are converted to
 * the shape a snapshot has now: the texts of a section under 	ranslations and
 * its properties under properties (the five settings flat on the section), the
 * texts of the page under page.fields and its properties under
 * page.properties, and the languages numbered from 1 (no language-independent
 * row: 1 = Deutsch, 2 = English).
 */
import { describe, expect, it } from 'vitest';
import bulk from './fixtures/bulk-version-comparing.json';
import { compareVersionStructures, summarizePageChanges } from '../pageVersionChanges';
import { type TPageFieldInfo } from '../../../../../../types/responses/admin/page-version.types';

const changes = compareVersionStructures(bulk.older, bulk.newer, {
    fieldInfo: bulk.field_info as TPageFieldInfo,
    languageNames: { 1: 'Deutsch (Schweiz)', 2: 'English (GB)' },
});

const line = (label: string, oldText: string, newText: string): string => `${label}: ${oldText} → ${newText}`;

describe('comparing the bulk versions A → B', () => {
    it('lists exactly the 9 removed sections, the container with its 3 sections inside counted once', () => {
        expect(changes.sections.filter((s) => s.status === 'removed').map((s) => [s.path.join(' › '), s.heading, s.nestedCount])).toEqual([
            ['Container “about-container”', 'Text “about-text-2”', 0],
            ['Paper “faq-paper”', 'Text “faq-q2”', 0],
            ['Paper “faq-paper”', 'Text “faq-a2”', 0],
            ['', 'Container “legacy-container”', 3],
            ['', 'Text “body-text-6”', 0],
            ['', 'Text “body-text-7”', 0],
            ['', 'Text “body-text-8”', 0],
            ['', 'Badge “new-badge”', 0],
            ['', 'Image “footer-image”', 0],
        ]);
    });

    it('lists exactly the 7 added sections where they were added, the new container with its 3 sections counted once', () => {
        expect(changes.sections.filter((s) => s.status === 'added').map((s) => [s.path.join(' › '), s.heading, s.nestedCount])).toEqual([
            ['', 'Text “new-intro-note”', 0],
            ['Card “team-card”', 'Text “team-text-2”', 0],
            ['Card “team-card”', 'Link “team-link-2”', 0],
            ['Paper “faq-paper”', 'Text “faq-q3”', 0],
            ['Paper “faq-paper”', 'Text “faq-a3”', 0],
            ['', 'Container “results-container”', 3],
            ['', 'Alert “update-alert”', 0],
        ]);
    });

    it('shows each changed setting with its inspector title and old and new value, and the two moves as moves', () => {
        const edited = changes.sections
            .filter((s) => s.status === 'changed' || s.status === 'unchanged')
            .map((s) => [s.heading, s.moved, s.changes.map((c) => line(c.label, c.oldValue.text, c.newValue.text))]);
        expect(edited).toEqual([
            ['Title “hero-title”', null, [line('Heading level', '1', '2')]],
            ['Text “intro-text”', null, [line('CSS classes', 'mt-4', 'mt-8 text-lg')]],
            ['Image “hero-image”', null, [line('Fluid', 'Yes', 'No')]],
            ['Button “cta-start”', null, [line('Path / external URL', '/start', '/begin'), line('Open in New Tab', 'No', 'Yes')]],
            ['Container “about-container”', null, [line('CSS classes', 'py-6', 'py-10'), line('Fluid', 'No', 'Yes')]],
            ['Text “body-text-5”', 'Moved from the page into Container “about-container”', []],
            ['Card “team-card”', null, [line('Border', 'Yes', 'No')]],
            ['Button “cta-contact”', 'Moved from the page into Card “team-card”', [line('Path / external URL', '/contact', '/kontakt')]],
            ['Alert “notice-alert”', null, [line('With Close Button', 'No', 'Yes')]],
            ['Link “privacy-link”', null, [line('URL', '/privacy', '/datenschutz')]],
        ]);
    });

    it('notes the new order on the page once and reports no reordering inside the edited containers', () => {
        expect(changes.notes).toEqual(['The order of the sections on the page changed.']);
        expect(changes.sections.flatMap((s) => s.notes)).toEqual([]);
    });

    it('puts the page settings in their own block', () => {
        expect(changes.page.map((c) => line(c.label, c.oldValue.text, c.newValue.text))).toEqual([
            line('Headless (no header and footer)', 'No', 'Yes'),
            line('Open in a modal', 'No', 'Yes'),
        ]);
    });

    it('lists every edited text once per language with the right counts, and no text of an added or removed section', () => {
        const byLanguage = changes.languages.map((language) => ({
            language: `${language.languageName}: ${language.added} added, ${language.changed} changed, ${language.removed} removed`,
            texts: language.texts.map((t) => `${t.kind} ${t.place} › ${line(t.label, t.oldValue.text, t.newValue.text)}`),
        }));
        expect(byLanguage).toEqual([
            {
                language: 'Deutsch (Schweiz): 1 added, 8 changed, 0 removed',
                texts: [
                    `changed Page › ${line('Title', 'Bulk-Vergleich', 'Bulk-Vergleich B')}`,
                    `changed Title “hero-title” › ${line('Content', 'Willkommen zur Studie', 'Willkommen zu unserer Studie')}`,
                    `changed Text “intro-text” › ${line('Text Content', 'Diese Seite erklärt die Studie.', 'Diese Seite erklärt die Studie ausführlich.')}`,
                    `changed Title “about-title” › ${line('Content', 'Über uns', 'Über das Team')}`,
                    `added Button “cta-contact” › ${line('Confirmation title', '(empty)', 'Seite verlassen?')}`,
                    `changed Text “faq-a1” › ${line('Text Content', 'Etwa 20 Minuten.', 'Etwa 25 Minuten.')}`,
                    `changed Alert “notice-alert” › ${line('Content', 'Die Studie endet im März.', 'Die Studie endet im April.')}`,
                    `changed Text “body-text-1” › ${line('Text Content', 'Absatz 1 auf Deutsch.', 'Absatz 1 auf Deutsch, überarbeitet.')}`,
                    `changed Text “body-text-2” › ${line('Text Content', 'Absatz 2 auf Deutsch.', 'Absatz 2 neu formuliert.')}`,
                ],
            },
            {
                language: 'English (GB): 1 added, 3 changed, 3 removed',
                texts: [
                    `changed Page › ${line('Title', 'Bulk comparing', 'Bulk comparing B')}`,
                    `changed Button “cta-start” › ${line('Label', 'Start now', 'Begin now')}`,
                    `changed Text “team-text” › ${line('Text Content', 'Three researchers.', 'Three researchers and a student.')}`,
                    `added Button “cta-contact” › ${line('Confirmation title', '(empty)', 'Leave the page?')}`,
                    `removed Text “body-text-3” › ${line('Text Content', 'Paragraph 3 in English.', '(empty)')}`,
                    `removed Text “body-text-4” › ${line('Text Content', 'Paragraph 4 in English.', '(empty)')}`,
                    `removed Text “closing-text” › ${line('Text Content', 'We look forward to you.', '(empty)')}`,
                ],
            },
        ]);
    });

    it('keeps the summary to five short sentences with counts and leaves the rest to the lists', () => {
        expect(summarizePageChanges(changes, 'Version 2')).toEqual({
            sentences: [
                'Version 2 added 7 sections in 3 places: Text “new-intro-note”, Text “team-text-2”, Link “team-link-2” and 4 more.',
                'Version 2 removed 9 sections: Text “about-text-2”, Text “faq-q2”, Text “faq-a2” and 6 more.',
                'Version 2 moved Text “body-text-5” into Container “about-container”.',
                'Version 2 moved Button “cta-contact” into Card “team-card”.',
                'Version 2 changed the settings of 9 sections: Title “hero-title”, Text “intro-text”, Image “hero-image” and 6 more.',
            ],
            more: 3,
        });
    });
});
