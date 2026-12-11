/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { loadSnapshot, validateAllExamples, validateTree } from '../../../../../../scripts/validate-ai-examples.mjs';

/**
 * Drift guard for the curated AI section examples
 * (`examples/sections/*.json`).
 *
 * Each example is validated DB-free against the committed live-schema snapshot
 * (`docs/reference/ai-prompts/style-schema.snapshot.json`) using the same
 * `scripts/validate-ai-examples.mjs` CI runs — so an example that is not a
 * `3.0` section bundle, re-introduces an obsolete field name (`mantine_*`,
 * non-reserved `shared_*`, `fields`, a setting next to `properties`), puts a text under
 * `properties` or a property under `texts`, uses the wrong locale, breaks a
 * parent/child slot, or holds a `css_mobile` token that would be dropped on
 * native fails here.
 */
describe('AI section examples stay valid against the live style schema', () => {
    it('every committed example validates with zero errors', async () => {
        const { files, errors } = await validateAllExamples();
        expect(files.length).toBeGreaterThan(0);
        const detail = errors
            .map((e: { file: string; path: string; message: string }) => `${e.file} ${e.path}: ${e.message}`)
            .join('\n');
        expect(detail).toBe('');
    });
});

describe('the example validator refuses what the importer refuses', () => {
    const bundle = (sections: unknown[]) => ({ format: 'selfhelp/section-bundle', version: '3.0', sections });
    const text = (properties: Record<string, unknown>, texts: Record<string, unknown> = {}) =>
        bundle([{ style_name: 'select', properties, texts }]);

    async function messages(example: unknown): Promise<string> {
        const { errors } = validateTree(example, await loadSnapshot(), 'qa.json');
        return errors.map((e: { message: string }) => e.message).join('\n');
    }

    it('accepts a bundle whose option labels are texts of the items it lists', async () => {
        expect(await messages(text(
            { name: 'mood', options: [{ value: 'good' }, { value: 'bad' }], css: 'p-2' },
            { label: { 'de-CH': 'Stimmung', 'en-GB': 'Mood' }, 'options.good': { 'de-CH': 'Gut', 'en-GB': 'Good' } },
        ))).toBe('');
    });

    it('refuses a bare list of sections and another version', async () => {
        expect(await messages([{ style_name: 'text' }])).toContain('bundle_format');
        expect(await messages({ format: 'selfhelp/section-bundle', version: '2.0', sections: [] })).toContain('bundle_version');
    });

    it('refuses the old keys of a section', async () => {
        expect(await messages(bundle([{ style_name: 'text', fields: {} }]))).toContain('unknown_key');
        expect(await messages(bundle([{ style_name: 'text', css: 'p-2' }]))).toContain('unknown_key');
    });

    it('refuses a text under properties and a property under texts', async () => {
        expect(await messages(bundle([{ style_name: 'text', properties: { text: 'Hi' } }]))).toContain('text_in_properties');
        expect(await messages(bundle([{ style_name: 'text', texts: { size: { 'de-CH': 'x', 'en-GB': 'x' } } }]))).toContain('property_in_texts');
    });

    it('refuses a text under the locale "all", in an unknown locale or without the default language', async () => {
        const one = (byLocale: Record<string, string>) => bundle([{ style_name: 'text', texts: { text: byLocale } }]);
        expect(await messages(one({ all: 'Hi', 'de-CH': 'Hi' }))).toContain('never "all"');
        expect(await messages(one({ 'de-CH': 'Hi', 'fr-FR': 'Salut' }))).toContain('unknown_locale');
        expect(await messages(one({ 'en-GB': 'Hi' }))).toContain('missing the default content language');
    });

    it('refuses the text of an option the section does not list', async () => {
        expect(await messages(text(
            { name: 'mood', options: [{ value: 'good' }] },
            { 'options.bad': { 'de-CH': 'Schlecht', 'en-GB': 'Bad' } },
        ))).toContain('unknown_text_key');
    });
});
