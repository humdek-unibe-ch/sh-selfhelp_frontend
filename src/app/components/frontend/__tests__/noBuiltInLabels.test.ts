/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Visitor labels come from the system texts (`useSystemText`), never from English literals in a
 * component. These are the texts of the deleted form list and on-behalf text constants; none
 * may appear again as a string literal or a JSX text.
 */
const DELETED_LITERALS = [
    'Add entry',
    'No entries yet.',
    'No entries match your search or filters.',
    'Type at least 2 characters to search.',
    'Clear search',
    'Any',
    'Reset search and filters',
    'Delete this entry? This cannot be undone.',
    'Loading entries',
    'The list could not be loaded.',
    'The list could not be refreshed. The entries shown may be out of date.',
    'Try again',
    'Back to the list',
    'Edit entry',
    'Entry saved.',
    'Entry created.',
    'Entry deleted.',
    'Discard your changes?',
    'You have changes that are not saved. If you leave now they are lost.',
    'Discard changes',
    'Keep editing',
    'This entry no longer exists or you may not open it.',
    'This list has no form to create or edit entries.',
    'This list is not configured yet.',
    'You may not edit this entry.',
    'Someone else changed this entry',
    'Your changes were not saved, and what you typed is still in the form.',
    'Review what changed',
    'Keep my changes and save over theirs',
    'Load the latest version',
    'Your changes will replace the newer version when you press save.',
    'This entry was changed by someone else, so it was not deleted. Reload the list to see the latest version.',
    'Reload the list',
    'Sign in to see your entries.',
    'You may not use this list.',
    'This link does not describe a valid list state.',
    'Show the whole list',
    'No earlier versions are available.',
    'Current version',
    'Compare selected',
    'Compare with current',
    'Restore this version',
    'Select two versions to compare',
    'The history of this entry is not available to you.',
    'Enter for a participant',
    'Myself',
    'No participants found',
    'Load more',
    'Choose again',
] as const;

/** Built from parts so a search for the names finds no file under this folder. */
const DELETED_CONSTANTS = ['FORM_LIST', 'ON_BEHALF'].map((prefix) => `${prefix}_TEXT`);

/**
 * Files with labels of their own that never came from the deleted constants and have no system
 * text key yet: the admin debug overlay, and the header search (its labels are a finding).
 */
const OWN_LABEL_FILES = new Set([
    join('layout', 'header', 'HeaderSearch.tsx'),
    join('styles', 'shared', 'debug-wrapper', 'DebugWrapper.tsx'),
]);

const ROOT = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
    const files: string[] = [];
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
            if (name !== '__tests__') {
                files.push(...sourceFiles(path));
            }
        } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
            files.push(path);
        }
    }
    return files;
}

function escape(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

describe('visitor components keep no built-in English label', () => {
    it('uses no deleted constant and none of its literals', () => {
        const found: string[] = [];
        for (const file of sourceFiles(ROOT)) {
            const source = readFileSync(file, 'utf8');
            const where = relative(ROOT, file);
            for (const name of DELETED_CONSTANTS) {
                if (new RegExp(`\\b${name}\\b`).test(source)) {
                    found.push(`${where}: ${name}`);
                }
            }
            if (OWN_LABEL_FILES.has(where)) {
                continue;
            }
            for (const literal of DELETED_LITERALS) {
                const quoted = new RegExp(`(['"\`])${escape(literal)}\\1|>\\s*${escape(literal)}\\s*<`);
                if (quoted.test(source)) {
                    found.push(`${where}: ${literal}`);
                }
            }
        }
        expect(found).toEqual([]);
    });
});
