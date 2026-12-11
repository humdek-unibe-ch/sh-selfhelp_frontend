/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { create } from 'zustand';

/**
 * The key of one text of an item inside a structured property (`itemTexts[field]`): the lasting id of the item (an
 * option's value), the text member when the item has more than one text (`null`: its first, usually only text) and the
 * id of a child item (a choice of a list control; `null`: the item itself).
 */
export function itemTextKey(itemId: string, part: string | null = null, childId: string | null = null): string {
    return JSON.stringify(childId === null ? [itemId, part] : [itemId, part, childId]);
}

/** Reads the item id, the member and the child id back from an {@link itemTextKey}. */
export function parseItemTextKey(key: string): { itemId: string; part: string | null; childId: string | null } {
    const parsed: unknown = JSON.parse(key);
    if (Array.isArray(parsed) && typeof parsed[0] === 'string') {
        return {
            itemId: parsed[0],
            part: typeof parsed[1] === 'string' ? parsed[1] : null,
            childId: typeof parsed[2] === 'string' ? parsed[2] : null,
        };
    }
    return { itemId: key, part: null, childId: null };
}

/** Texts of the items of every structured property: field name -> item text key -> language id -> text. */
export type TItemTexts = Record<string, Record<string, Record<number, string>>>;

interface ISectionFormState {
    // Section name
    sectionName: string;

    // Section properties (non-translatable fields): one value for everybody. The five settings of a
    // section (condition, data_config, css, css_mobile, debug) are properties like the others.
    properties: Record<string, string | boolean>;

    // Field values by language (translatable fields)
    fields: Record<string, Record<number, string>>;

    // Texts of the items of structured properties (an option's label), by language
    itemTexts: TItemTexts;
}

interface ISectionFormStore extends ISectionFormState {
    // Actions for updating individual fields
    setSectionName: (name: string) => void;
    setContentField: (fieldName: string, languageId: number, value: string) => void;
    setPropertyField: (fieldName: string, value: string | boolean) => void;
    /** Replaces the texts of all items of one structured property (what its editor holds after an edit). */
    setItemTexts: (fieldName: string, texts: Record<string, Record<number, string>>) => void;

    // Bulk actions
    setFormValues: (values: ISectionFormState) => void;
    reset: () => void;
}

const defaultState: ISectionFormState = {
    sectionName: '',
    properties: {},
    fields: {},
    itemTexts: {},
};

export const useSectionFormStore = create<ISectionFormStore>((set) => ({
    ...defaultState,

    setSectionName: (name: string) => set((state) => ({
        ...state,
        sectionName: name
    })),

    setContentField: (fieldName: string, languageId: number, value: string) => set((state) => ({
        ...state,
        fields: {
            ...state.fields,
            [fieldName]: {
                ...(state.fields[fieldName] || {}),
                [languageId]: value
            }
        }
    })),

    setPropertyField: (fieldName: string, value: string | boolean) => set((state) => ({
        ...state,
        properties: {
            ...state.properties,
            [fieldName]: value
        }
    })),

    setItemTexts: (fieldName: string, texts: Record<string, Record<number, string>>) => set((state) => ({
        ...state,
        itemTexts: {
            ...state.itemTexts,
            [fieldName]: texts,
        },
    })),

    setFormValues: (values: ISectionFormState) => set(() => values),

    reset: () => set(() => defaultState)
}));

export type { ISectionFormState };
