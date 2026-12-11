/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { itemTextKey } from '../../../../store/sectionFormStore';
import type { ITextKeyDeclaration } from '../../../../../types/requests/admin/fields.types';
import type { IUpdateSectionItemText } from '../../../../../types/requests/admin/update-section.types';
import type { ISectionFieldItemText } from '../../../../../types/responses/admin/admin.types';
import { itemTextsFromAnswer } from '../field-components/option-catalog-editor.utils';

/** One place for a text in a structured property: the item, the child item (or null) and the member (null: the first). */
export interface IStructureTextSlot {
    itemId: string;
    childId: string | null;
    part: string | null;
}

/** The `id` of a declaration whose items are plain values that name themselves (the keys of `fields_map`). */
const SELF_ID = '.';

function tokens(path: string): string[] {
    return path.match(/\[\*\]|[A-Za-z0-9_]+/g) ?? [];
}

function collect(node: unknown, steps: string[], found: unknown[]): void {
    if (steps.length === 0) {
        found.push(node);
        return;
    }
    const [step, ...rest] = steps;
    if (step === '[*]') {
        if (Array.isArray(node)) {
            node.forEach((child) => collect(child, rest, found));
        }
        return;
    }
    if (node !== null && typeof node === 'object' && !Array.isArray(node) && step in node) {
        collect((node as Record<string, unknown>)[step], rest, found);
    }
}

function idOf(item: unknown, idMember: string): string | null {
    const raw = idMember === SELF_ID
        ? item
        : (item !== null && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>)[idMember] : null);
    if ((typeof raw !== 'string' && typeof raw !== 'number') || String(raw).trim() === '') {
        return null;
    }
    return String(raw);
}

/**
 * The places for a text the items of a structured property have, read the way the server reads them
 * (`StructureTexts::slots`, lenient): items without an id and repeated ids are skipped.
 */
export function structureTextSlots(raw: string, declarations: ITextKeyDeclaration[] | undefined): IStructureTextSlot[] {
    if (!declarations || declarations.length === 0 || raw.trim() === '') {
        return [];
    }
    let structure: unknown;
    try {
        structure = JSON.parse(raw);
    } catch {
        return [];
    }

    const slots: IStructureTextSlot[] = [];
    for (const declaration of declarations) {
        const items: unknown[] = [];
        collect(structure, tokens(declaration.items), items);
        const seen = new Set<string>();
        for (const item of items) {
            const itemId = idOf(item, declaration.id);
            if (itemId === null || seen.has(itemId)) {
                continue;
            }
            seen.add(itemId);
            declaration.texts.forEach((member, position) => {
                slots.push({ itemId, childId: null, part: position === 0 && !declaration.named ? null : member });
            });
            for (const child of declaration.children ?? []) {
                const children: unknown[] = [];
                collect(item, tokens(child.items), children);
                const seenChildren = new Set<string>();
                for (const childItem of children) {
                    const childId = idOf(childItem, child.id);
                    if (childId === null || seenChildren.has(childId)) {
                        continue;
                    }
                    seenChildren.add(childId);
                    child.texts.forEach((member, position) => {
                        slots.push({ itemId, childId, part: position === 0 && !child.named ? null : member });
                    });
                }
            }
        }
    }
    return slots;
}

/** The key of a slot in the section form store ({@link itemTextKey}). */
export function slotKey(slot: IStructureTextSlot): string {
    return itemTextKey(slot.itemId, slot.part, slot.childId);
}

/**
 * The `itemTexts` of a section save for one structured property: the text of every slot the property holds now, per
 * language. A language that has no text now but had one when the section was loaded is sent empty (the empty text
 * removes the stored one); a language that never had one is left out. Texts of items that are gone are not sent: the
 * server removes them with the item.
 */
export function buildStructureItemTextEntries(
    fieldId: number,
    raw: string,
    declarations: ITextKeyDeclaration[] | undefined,
    texts: Record<string, Record<number, string>>,
    languageIds: number[],
    loaded: ISectionFieldItemText[] | undefined,
): IUpdateSectionItemText[] {
    const before = itemTextsFromAnswer(loaded);
    const entries: IUpdateSectionItemText[] = [];
    for (const slot of structureTextSlots(raw, declarations)) {
        const key = slotKey(slot);
        const current = texts[key] ?? {};
        const stored = before[key] ?? {};
        for (const languageId of languageIds) {
            const text = current[languageId] ?? '';
            if (text.trim() === '' && (stored[languageId] ?? '') === '') {
                continue;
            }
            entries.push({
                fieldId,
                itemId: slot.itemId,
                ...(slot.childId !== null ? { childId: slot.childId } : {}),
                ...(slot.part !== null ? { part: slot.part } : {}),
                languageId,
                value: text,
            });
        }
    }
    return entries;
}
