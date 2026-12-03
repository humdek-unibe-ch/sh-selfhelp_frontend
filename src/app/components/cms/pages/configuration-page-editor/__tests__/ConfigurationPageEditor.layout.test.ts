/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The admin page route gives its editors a fixed-height main with
 * `overflow: hidden` (`AdminShell fullHeightMain`), so the configuration editor
 * must scroll itself, or a long page (sh-mail-config, sh-mobile-config) cannot
 * be scrolled past the window. jsdom has no layout, so the rule is checked in
 * the styles the root element uses.
 */
describe('ConfigurationPageEditor layout', () => {
    const dir = resolve(__dirname, '..');
    const css = readFileSync(resolve(dir, 'ConfigurationPageEditor.module.css'), 'utf8');
    const tsx = readFileSync(resolve(dir, 'ConfigurationPageEditor.tsx'), 'utf8');

    const rule = (selector: string): string => {
        const match = new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`).exec(css);
        return match?.[1] ?? '';
    };

    it('scrolls inside its own root, which fills the main area', () => {
        const root = rule('backgroundGray');
        expect(root).toMatch(/height:\s*100%/);
        expect(root).toMatch(/overflow-y:\s*auto/);
        expect(root).not.toMatch(/min-height/);
        expect(tsx).toMatch(/<Box className=\{styles\.backgroundGray\}/);
    });

    it('does not stretch the inner column to the root height (cards would be squeezed)', () => {
        expect(tsx).not.toMatch(/styles\.fullHeight/);
        expect(rule('fullHeight')).toBe('');
    });
});
