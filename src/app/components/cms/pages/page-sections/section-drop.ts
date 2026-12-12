/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IPageSectionWithFields } from '../../../../../types/common/pages.type';

/** The indent of one nesting level in the sections list (`.childrenContainer` padding). */
export const LEVEL_INDENT = 16;

/** A place a drop below a row may land: beside `section`, in `parentId` (null = the page's top level). */
interface ISectionDropStep {
    section: IPageSectionWithFields;
    parentId: number | null;
}

/**
 * The places a drop below `sectionId` can land, from its own level outwards.
 * The first is beside the section itself; each next one is beside its parent,
 * as long as the row below which the drop happens is still the last line of
 * that parent (the section is the last child, and so is each block in
 * between). So below the last row of a page every level up to the top level
 * is reachable; below a row in the middle of a block only its own level is.
 */
export function sectionsToClimb(roots: IPageSectionWithFields[], sectionId: number): ISectionDropStep[] {
    const path = pathTo(roots, sectionId);
    const steps: ISectionDropStep[] = [];
    for (let i = path.length - 1; i >= 0; i--) {
        const parent = i > 0 ? path[i - 1] : null;
        steps.push({ section: path[i], parentId: parent?.id ?? null });
        const siblings = parent ? parent.children : roots;
        const last = [...siblings].sort((a, b) => a.position - b.position).at(-1);
        if (last?.id !== path[i].id) break;
    }
    return steps;
}

/** The sections from a top-level one down to `sectionId` (empty when it is not in the tree). */
function pathTo(sections: IPageSectionWithFields[], sectionId: number): IPageSectionWithFields[] {
    for (const section of sections) {
        if (section.id === sectionId) return [section];
        const below = pathTo(section.children ?? [], sectionId);
        if (below.length > 0) return [section, ...below];
    }
    return [];
}

/**
 * The level a drop below a row lands on, from how far the pointer is from the
 * row's left edge: one indent step per level, so moving left climbs out of
 * the blocks the row ends, never above `lowest` and never below the row's own level.
 */
export function levelFromPointer(pointerX: number, rowLeft: number, level: number, lowest: number): number {
    return Math.max(lowest, Math.min(level, Math.floor((pointerX - rowLeft) / LEVEL_INDENT)));
}
