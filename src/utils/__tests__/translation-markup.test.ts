/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import {
    buildTagTable,
    checkMarkup,
    liveMarkupCheck,
    plainSourceLine,
    tokenizeMarkup,
} from '../translation-markup';

describe('translation-markup', () => {
    it('round-trips tags and variables for a TipTap paragraph with a variable', () => {
        const source = '<p>Hi <strong>{{user.name}}</strong></p>';
        const tokens = tokenizeMarkup(source, source, true);
        expect(tokens.map((t) => t.type)).toEqual([
            'open',
            'text',
            'open',
            'variable',
            'close',
            'close',
        ]);
        expect(tokens.find((t) => t.type === 'variable')?.raw).toBe('{{user.name}}');
        expect(checkMarkup(tokens, tokens)).toBeNull();
    });

    it('keeps single-line-paragraph and email style span bytes as tags', () => {
        const source =
            '<p class="single-line-paragraph">Last Name</p><span style="color: red">x</span>';
        const table = buildTagTable(source);
        expect(Object.keys(table.tags).length).toBeGreaterThanOrEqual(2);
        const tokens = tokenizeMarkup(source, source, true, table);
        expect(checkMarkup(tokens, tokens)).toBeNull();
    });

    it('accepts a moved pair and refuses a missing source tag', () => {
        const source = '<p>Hi <strong>there</strong></p>';
        const sourceTokens = tokenizeMarkup(source, source, true);
        const moved = '<p><strong>Hi there</strong></p>';
        const movedTokens = tokenizeMarkup(source, moved, true);
        expect(checkMarkup(sourceTokens, movedTokens)).toBeNull();

        const missingStrong = '<p>Hi there</p>';
        const missingTokens = tokenizeMarkup(source, missingStrong, true);
        expect(checkMarkup(sourceTokens, missingTokens)).toBe('tags_mismatch');
    });

    it('refuses an unknown tag id and a crossed pair', () => {
        const source = '<p><strong>a</strong><em>b</em></p>';
        const sourceTokens = tokenizeMarkup(source, source, true);
        // Crossed: open p, open strong, open em, close strong, close em, close p
        const crossed = [
            { type: 'open' as const, id: '1' },
            { type: 'open' as const, id: '2' },
            { type: 'open' as const, id: '3' },
            { type: 'close' as const, id: '2' },
            { type: 'close' as const, id: '3' },
            { type: 'close' as const, id: '1' },
        ];
        expect(checkMarkup(sourceTokens, crossed)).toBe('tags_mismatch');

        const unknown = [...sourceTokens, { type: 'single' as const, id: '9' }];
        expect(checkMarkup(sourceTokens, unknown)).toBe('tags_mismatch');
    });

    it('refuses a missing or extra variable', () => {
        const source = '<p>{{user.name}} and {{record.section_238}}</p>';
        const sourceTokens = tokenizeMarkup(source, source, true);

        const missing = tokenizeMarkup(source, '<p>{{user.name}}</p>', true);
        expect(checkMarkup(sourceTokens, missing)).toBe('variables_mismatch');

        const extra = tokenizeMarkup(
            source,
            '<p>{{user.name}} and {{record.section_238}} {{x}}</p>',
            true,
        );
        expect(checkMarkup(sourceTokens, extra)).toBe('variables_mismatch');
    });

    it('live check warns without blocking when a variable is missing', () => {
        const source = '<p>Hi {{record.section_238}}</p>';
        const check = liveMarkupCheck(source, '<p>Hi</p>', 'html');
        expect(check.refusal).toBe('variables_mismatch');
        expect(check.missingVariables).toEqual(['{{record.section_238}}']);
        expect(check.formattingOk).toBe(true);
    });

    it('markdown units only protect variables', () => {
        const source = '# Title {{user.name}}';
        const tokens = tokenizeMarkup(source, source, false);
        expect(tokens.every((t) => t.type === 'text' || t.type === 'variable')).toBe(true);
        const line = plainSourceLine(source, 'markdown');
        expect(line).toContain('{{user.name}}');
        expect(line).toContain('Title');
        // Tags are not stripped for markdown; `#` is plain text.
        expect(line).toContain('#');
    });

    it('tags are not counted for text or markdown; variables still are', () => {
        const source = 'Q&A {{user.name}}';
        const textCheck = liveMarkupCheck(source, 'Q&A', 'text');
        expect(textCheck.formattingOk).toBe(true);
        expect(textCheck.missingTagCount).toBe(0);
        expect(textCheck.refusal).toBe('variables_mismatch');
        expect(textCheck.missingVariables).toEqual(['{{user.name}}']);

        const mdSource = '# Hi <b>x</b> {{x}}';
        const mdCheck = liveMarkupCheck(mdSource, '# Hi <b>x</b>', 'markdown');
        expect(mdCheck.formattingOk).toBe(true);
        expect(mdCheck.missingTagCount).toBe(0);
        expect(mdCheck.refusal).toBe('variables_mismatch');
        expect(mdCheck.missingVariables).toEqual(['{{x}}']);
    });

    it('plainSourceLine strips tags only for html and keeps variables', () => {
        expect(plainSourceLine('<p>Hi <strong>{{user.name}}</strong></p>', 'html')).toBe(
            'Hi {{user.name}}',
        );
        // format text: angle brackets stay (no tag tokenization).
        expect(plainSourceLine('<p class="single-line-paragraph">Last Name</p>', 'text')).toBe(
            '<p class="single-line-paragraph">Last Name</p>',
        );
    });
});
