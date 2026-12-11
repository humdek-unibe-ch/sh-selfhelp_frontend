/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IUpdateSectionItemText } from '../../../../../types/requests/admin/update-section.types';
import type { ISectionFieldItemText } from '../../../../../types/responses/admin/admin.types';
import { itemTextKey, parseItemTextKey } from '../../../../store/sectionFormStore';

export interface IOptionEditorLanguage {
    id: number;
    language: string;
    locale?: string;
}

export interface IOptionEditorRow {
    /** The lasting id of the option: the stored value, and the id of its texts. */
    value: string;
    sort: string;
    disabled: boolean;
    meta?: Record<string, unknown>;
    /** The label per language id; a language without a label inherits the default language's. */
    labels: Record<number, string>;
    /** The option was stored by an earlier save: its code names one answer for good and is read-only. */
    saved?: boolean;
}

export interface IOptionEditorIssue {
    rowIndex: number;
    field: 'value' | 'sort' | 'label';
    message: string;
    languageId?: number;
}

/** Labels of the options by option value and language id: what the section form store keeps for one option catalogue. */
export type TOptionLabels = Record<string, Record<number, string>>;

const OPTION_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function parseJson(raw: string): unknown {
    if (raw.trim() === '') {
        return null;
    }
    try {
        return JSON.parse(raw) as unknown;
    } catch {
        return null;
    }
}

/** The option values a stored catalogue holds, in order, without repeats. */
export function parseOptionValues(catalogRaw: string | null | undefined): string[] {
    const parsed = parseJson(catalogRaw ?? '');
    if (!Array.isArray(parsed)) {
        return [];
    }
    const values: string[] = [];
    for (const item of parsed) {
        const value = item && typeof item === 'object' && !Array.isArray(item)
            ? (item as Record<string, unknown>).value
            : undefined;
        if (typeof value === 'string' && value !== '' && !values.includes(value)) {
            values.push(value);
        }
    }
    return values;
}

/**
 * The editor rows of a catalogue. A catalogue holds the lasting value of each option (plus its order, `disabled` and
 * `meta`); the labels are texts kept beside it, per option value and language.
 *
 * @param catalogRaw   the catalogue JSON
 * @param labels       the label of each option per language
 * @param savedValues  the values the server stored: those rows are `saved` and their code is read-only
 */
export function parseOptionEditorRows(
    catalogRaw: string,
    labels: TOptionLabels,
    languages: IOptionEditorLanguage[],
    savedValues: readonly string[] = [],
): IOptionEditorRow[] {
    const parsed = parseJson(catalogRaw);
    if (!Array.isArray(parsed)) {
        return [];
    }

    const seenSaved = new Set<string>();

    return parsed.map((item) => {
        const entry = item && typeof item === 'object' && !Array.isArray(item)
            ? item as Record<string, unknown>
            : {};
        const value = typeof entry.value === 'string' ? entry.value : '';
        const explicitMeta = entry.meta
            && typeof entry.meta === 'object'
            && !Array.isArray(entry.meta)
            ? entry.meta as Record<string, unknown>
            : {};
        const meta = typeof entry.description === 'string'
            && entry.description.trim() !== ''
            && explicitMeta.description === undefined
            ? { ...explicitMeta, description: entry.description.trim() }
            : explicitMeta;
        const rowLabels: Record<number, string> = {};
        for (const language of languages) {
            rowLabels[language.id] = labels[value]?.[language.id] ?? '';
        }
        const saved = value !== '' && savedValues.includes(value) && !seenSaved.has(value);
        if (saved) {
            seenSaved.add(value);
        }

        return {
            value,
            sort: typeof entry.sort === 'number' ? String(entry.sort) : '',
            disabled: entry.disabled === true,
            ...(Object.keys(meta).length > 0 ? { meta } : {}),
            labels: rowLabels,
            ...(saved ? { saved: true } : {}),
        };
    });
}

/**
 * The issues of the rows. A row needs a code that is valid and not used twice. The label of the default language is
 * the text every other language falls back to, so an option needs one there; the other languages may stay empty.
 */
export function validateOptionEditorRows(
    rows: IOptionEditorRow[],
    defaultLanguage: IOptionEditorLanguage | null,
): IOptionEditorIssue[] {
    const issues: IOptionEditorIssue[] = [];
    const firstRowByCode = new Map<string, number>();

    rows.forEach((row, rowIndex) => {
        const code = row.value.trim();
        if (code === '') {
            issues.push({
                rowIndex,
                field: 'value',
                message: `Row ${rowIndex + 1}: code is required.`,
            });
        } else if (!OPTION_CODE_PATTERN.test(code)) {
            issues.push({
                rowIndex,
                field: 'value',
                message: `Row ${rowIndex + 1}: code "${row.value}" may contain only letters, numbers, dot, underscore, and hyphen.`,
            });
        } else if (firstRowByCode.has(code)) {
            issues.push({
                rowIndex,
                field: 'value',
                message: `Row ${rowIndex + 1}: code "${code}" duplicates row ${(firstRowByCode.get(code) ?? 0) + 1}.`,
            });
        } else {
            firstRowByCode.set(code, rowIndex);
        }

        if (defaultLanguage !== null && (row.labels[defaultLanguage.id] ?? '').trim() === '') {
            issues.push({
                rowIndex,
                field: 'label',
                languageId: defaultLanguage.id,
                message: `Row ${rowIndex + 1}, ${defaultLanguage.language}${defaultLanguage.locale ? ` (${defaultLanguage.locale})` : ''}: label is required.`,
            });
        }
    });

    return issues;
}

export function validateSerializedOptionConfiguration(
    catalogRaw: string,
    labels: TOptionLabels,
    languages: IOptionEditorLanguage[],
    defaultLanguage: IOptionEditorLanguage | null,
): IOptionEditorIssue[] {
    const catalog = parseJson(catalogRaw);
    if (catalogRaw.trim() !== '' && !Array.isArray(catalog)) {
        return [{
            rowIndex: -1,
            field: 'value',
            message: 'Options must be a valid JSON array.',
        }];
    }

    return validateOptionEditorRows(parseOptionEditorRows(catalogRaw, labels, languages), defaultLanguage);
}

/** The catalogue JSON of the rows: the lasting value, the order, `disabled` and `meta`; the texts are not part of it. */
export function serializeOptionEditorRows(rows: IOptionEditorRow[]): string {
    return JSON.stringify(rows.map((row, index) => ({
        value: row.value.trim(),
        sort: index + 1,
        ...(row.disabled ? { disabled: true } : {}),
        ...(row.meta && Object.keys(row.meta).length > 0 ? { meta: row.meta } : {}),
    })), null, 2);
}

/** Keep row order and assign sequential sort values before persisting. */
export function orderOptionEditorRows(rows: IOptionEditorRow[]): IOptionEditorRow[] {
    return rows.map((row, index) => ({
        ...row,
        sort: String(index + 1),
    }));
}

/** The labels of the rows by option value and language id; an empty label is left out. */
export function optionEditorLabels(rows: IOptionEditorRow[]): TOptionLabels {
    const labels: TOptionLabels = {};
    for (const row of rows) {
        const code = row.value.trim();
        if (code === '') {
            continue;
        }
        const byLanguage: Record<number, string> = {};
        for (const [languageId, label] of Object.entries(row.labels)) {
            if (label.trim() !== '') {
                byLanguage[Number(languageId)] = label;
            }
        }
        labels[code] = byLanguage;
    }
    return labels;
}

/** The labels of an option catalogue as the section form store keeps them (item text key -> language id -> text). */
export function labelsFromItemTexts(itemTexts: Record<string, Record<number, string>> | undefined): TOptionLabels {
    const labels: TOptionLabels = {};
    for (const [key, byLanguage] of Object.entries(itemTexts ?? {})) {
        const { itemId, part } = parseItemTextKey(key);
        if (part === null) {
            labels[itemId] = byLanguage;
        }
    }
    return labels;
}

/** The labels as the section form store keeps them. */
export function itemTextsFromLabels(labels: TOptionLabels): Record<string, Record<number, string>> {
    const itemTexts: Record<string, Record<number, string>> = {};
    for (const [itemId, byLanguage] of Object.entries(labels)) {
        itemTexts[itemTextKey(itemId)] = byLanguage;
    }
    return itemTexts;
}

/** The form store's item texts of the answer of the server: what each structured property's items hold per language. */
export function itemTextsFromAnswer(itemTexts: ISectionFieldItemText[] | undefined): Record<string, Record<number, string>> {
    const result: Record<string, Record<number, string>> = {};
    for (const entry of itemTexts ?? []) {
        const byLanguage: Record<number, string> = {};
        for (const translation of entry.translations) {
            if (translation.content !== null && translation.content !== '') {
                byLanguage[translation.language_id] = translation.content;
            }
        }
        result[itemTextKey(entry.item_id, entry.part, entry.child_id ?? null)] = byLanguage;
    }
    return result;
}

/**
 * The `itemTexts` of a section save for one structured property: the text of every item the catalogue holds, per
 * language. A language that has no text now but had one when the section was loaded is sent empty (the empty text
 * removes the stored one); a language that never had one is left out.
 */
export function buildItemTextEntries(
    fieldId: number,
    catalogRaw: string,
    texts: Record<string, Record<number, string>>,
    languages: IOptionEditorLanguage[],
    loaded: ISectionFieldItemText[] | undefined,
): IUpdateSectionItemText[] {
    const entries: IUpdateSectionItemText[] = [];
    const loadedByKey = new Map<string, Record<number, string>>();
    for (const [key, byLanguage] of Object.entries(itemTextsFromAnswer(loaded))) {
        loadedByKey.set(key, byLanguage);
    }

    for (const itemId of parseOptionValues(catalogRaw)) {
        const key = itemTextKey(itemId);
        const current = texts[key] ?? {};
        const before = loadedByKey.get(key) ?? {};
        for (const language of languages) {
            const text = current[language.id] ?? '';
            if (text.trim() !== '' || (before[language.id] ?? '') !== '') {
                entries.push({ fieldId, itemId, languageId: language.id, value: text });
            }
        }
    }

    return entries;
}

