/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import type { IPageSectionWithFields } from '../../../../../../types/common/pages.type';
import { LEVEL_INDENT, levelFromPointer, sectionsToClimb } from '../section-drop';

const node = (id: number, position: number, children: IPageSectionWithFields[] = []) =>
    ({ id, position, children, section_name: `s${id}` }) as unknown as IPageSectionWithFields;

// page (1) > [ hero (2) > [title (3), text (4)], list (5) > [card (6)] ]
const roots = [node(1, 1, [node(2, 1, [node(3, 1), node(4, 2)]), node(5, 2, [node(6, 1)])])];

describe('sectionsToClimb', () => {
    it('lets a drop below the last row of the page reach every level up to the top level', () => {
        const steps = sectionsToClimb(roots, 6);
        expect(steps.map((step) => [step.section.id, step.parentId])).toEqual([[6, 5], [5, 1], [1, null]]);
    });

    it('stops at the block a row does not end', () => {
        // text (4) ends hero (2), but hero is not the last block of page (1)
        expect(sectionsToClimb(roots, 4).map((step) => step.section.id)).toEqual([4, 2]);
        // title (3) is followed by text (4): only its own level
        expect(sectionsToClimb(roots, 3).map((step) => step.section.id)).toEqual([3]);
    });
});

describe('levelFromPointer', () => {
    it('climbs one level per indent step the pointer moves left, within the allowed range', () => {
        const rowLeft = 100;
        expect(levelFromPointer(rowLeft + 3 * LEVEL_INDENT + 40, rowLeft, 3, 0)).toBe(3);
        expect(levelFromPointer(rowLeft + LEVEL_INDENT + 2, rowLeft, 3, 0)).toBe(1);
        expect(levelFromPointer(rowLeft + 2, rowLeft, 3, 0)).toBe(0);
        expect(levelFromPointer(rowLeft + 2, rowLeft, 3, 2)).toBe(2);
    });
});
