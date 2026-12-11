/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * What changed between two stored page structures (`page_json` of a page
 * version or of the draft), in the words of the page editor: sections by
 * their style and name, fields by their inspector title, texts per language,
 * and a few plain sentences for the top of the comparison dialog.
 *
 * Sections are matched by id. A field that holds one value per language
 * (a content field, stored under `translations`) is listed per language; every
 * other field is a property of its section (stored under `properties`, the
 * five settings flat on the section) and one value for everybody.
 */

import { parseTextItemKey } from '@selfhelp/shared';
import { type TPageFieldInfo } from '../../../../../types/responses/admin/page-version.types';

/** A value ready to show; `code` is shown in a monospace font. */
export interface IDisplayValue {
    text: string;
    kind: 'text' | 'code' | 'empty';
}

export interface IFieldChange {
    field: string;
    label: string;
    oldValue: IDisplayValue;
    newValue: IDisplayValue;
}

export interface ISectionChange {
    key: string;
    /** e.g. `Text “intro”` or `Button “Save”`. */
    heading: string;
    styleName: string;
    canHaveChildren: boolean;
    /** Headings of the enclosing sections, outermost first. */
    path: string[];
    status: 'added' | 'removed' | 'changed' | 'unchanged';
    /** Set when the section went to another parent, e.g. `Moved from the page into Card “intro”`. */
    moved: string | null;
    /** Sections nested in an added or removed section; they are not listed one by one. */
    nestedCount: number;
    notes: string[];
    changes: IFieldChange[];
}

export interface ITextChange {
    /** Groups the texts of one section (or of the page) inside a language. */
    placeKey: string;
    place: string;
    styleName: string | null;
    path: string[];
    field: string;
    label: string;
    kind: 'added' | 'changed' | 'removed';
    oldValue: IDisplayValue;
    newValue: IDisplayValue;
}

export interface ILanguageTexts {
    languageId: string;
    languageName: string;
    added: number;
    changed: number;
    removed: number;
    texts: ITextChange[];
}

export interface IPageVersionChanges {
    /** Settings of the page itself (keyword, URL, modal, ...). */
    page: IFieldChange[];
    /** Order changes among the sections directly on the page. */
    notes: string[];
    languages: ILanguageTexts[];
    sections: ISectionChange[];
    total: number;
    hasChanges: boolean;
}

export interface IPageCompareHelpers {
    fieldInfo?: TPageFieldInfo;
    /** Language name by language id, e.g. `{ 2: 'Deutsch (Schweiz)' }`. */
    languageNames?: Record<string, string>;
}

type TJson = Record<string, unknown>;

interface IFlatSection {
    key: string;
    json: TJson;
    styleName: string;
    heading: string;
    parentKey: string | null;
    ancestorKeys: string[];
    path: string[];
    /** Positions from the page down to the section, for ordering. */
    order: number[];
}

// Section keys that are no fields: structure, ids and what the tree already shows.
const STRUCTURE_KEYS = new Set([
    'id', 'path', 'level', 'position', 'children', 'id_styles', 'style_name', 'can_have_children', 'translations', 'properties', 'debug',
]);

// Section settings that every style has; they are stored on the section, not as style fields.
const SECTION_SETTINGS: Record<string, { label: string; code: boolean }> = {
    section_name: { label: 'Section name', code: false },
    css: { label: 'CSS classes', code: true },
    css_mobile: { label: 'Mobile CSS classes', code: true },
    condition: { label: 'Visibility condition', code: true },
    data_config: { label: 'Data configuration', code: true },
};

const PAGE_SETTINGS: Record<string, string> = {
    keyword: 'Keyword',
    url: 'URL',
    parent_page_id: 'Parent page',
    is_headless: 'Headless (no header and footer)',
};

const PAGE_FIELD_LABELS: Record<string, string> = {
    title: 'Title',
    description: 'Description',
    open_in_modal: 'Open in a modal',
    modal_width: 'Modal width',
    modal_height: 'Modal height',
};

const CODE_FIELD_TYPES = new Set(['code', 'json', 'condition', 'data-config', 'fields-map', 'entry-filter', 'css', 'select-css']);
const YES_NO_FIELD_TYPES = new Set(['checkbox']);
const MAX_TEXT = 500;

function isPlainObject(value: unknown): value is TJson {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const ACRONYMS: Record<string, string> = { css: 'CSS', html: 'HTML', id: 'ID', js: 'JS', pdf: 'PDF', url: 'URL' };

/** `survey_js` -> `Survey JS`: words, abbreviations in capitals, the first letter upper case. */
function humanize(name: string): string {
    const words = name.replace(/[-_]+/g, ' ').trim().toLowerCase().split(/\s+/).map((word) => ACRONYMS[word] ?? word).join(' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/** `entry-list` -> `Entry list`. */
function humanizeStyleName(styleName: string): string {
    return humanize(styleName);
}

/**
 * The name of a text of an item of a structured property (`options.open`, `list_columns.section_240`) as the editor
 * says it: the property's title, a dot and the item's id; a plain field name is humanized as before.
 */
function textLabel(field: string, titleOf: (property: string) => string | undefined): string {
    const item = parseTextItemKey(field);
    if (item === null) {
        return titleOf(field) ?? humanizeFieldName(field);
    }
    const property = titleOf(item.property) ?? humanizeFieldName(item.property);
    return item.member === null ? `${property} · ${item.itemId}` : `${property} · ${item.itemId} · ${item.member}`;
}

/** `web_text_variant` -> `Text variant (web)`; the fallback when the style gives a field no title. */
export function humanizeFieldName(field: string): string {
    const platform = field.startsWith('web_') ? 'web' : field.startsWith('mobile_') ? 'mobile' : null;
    const label = humanize(platform ? field.slice(platform.length + 1) : field);
    return platform ? `${label} (${platform})` : label;
}

/** Visible text of stored HTML; an inert parser, so nothing in it loads or runs. */
export function htmlToText(html: string): string {
    const spaced = html.replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '$&\n');
    let text: string;
    if (typeof DOMParser === 'undefined') {
        text = spaced.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, '');
    } else {
        const body = new DOMParser().parseFromString(spaced, 'text/html').body;
        body.querySelectorAll('script, style, template, noscript').forEach((element) => element.remove());
        text = body.textContent ?? '';
    }
    return text.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

function rawText(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    return JSON.stringify(value);
}

/** `{ content }` field values carry their value in `content`. */
function contentOf(value: unknown): unknown {
    return isPlainObject(value) && 'content' in value ? value.content : value;
}

function isEmptyValue(value: unknown): boolean {
    if (value === null || value === undefined) return true;
    if (Array.isArray(value)) return value.length === 0;
    if (isPlainObject(value)) return Object.keys(value).length === 0;
    const text = rawText(value);
    return text.trim() === '' || (text.includes('<') && htmlToText(text) === '');
}

export function formatValue(value: unknown, fieldType: string | null, code = false): IDisplayValue {
    if (isEmptyValue(value)) {
        return YES_NO_FIELD_TYPES.has(fieldType ?? '') ? { text: 'No', kind: 'text' } : { text: '(empty)', kind: 'empty' };
    }
    if (YES_NO_FIELD_TYPES.has(fieldType ?? '') || typeof value === 'boolean') {
        const text = rawText(value).toLowerCase();
        return { text: text === '1' || text === 'true' ? 'Yes' : 'No', kind: 'text' };
    }
    if (code || CODE_FIELD_TYPES.has(fieldType ?? '') || isPlainObject(value) || Array.isArray(value)) {
        return { text: shorten(rawText(value)), kind: 'code' };
    }
    const text = rawText(value);
    return { text: shorten(text.includes('<') ? htmlToText(text) : text), kind: 'text' };
}

function shorten(text: string): string {
    return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text;
}

function sameValue(a: unknown, b: unknown): boolean {
    if (isEmptyValue(a) && isEmptyValue(b)) return true;
    return rawText(a) === rawText(b);
}

function translationsOf(section: TJson): Record<string, TJson> {
    const translations = section.translations;
    if (!isPlainObject(translations)) return {};
    const result: Record<string, TJson> = {};
    for (const [language, fields] of Object.entries(translations)) {
        if (isPlainObject(fields)) result[language] = fields;
    }
    return result;
}

/** The stored properties of a section: name -> value, the five settings not included (they stay flat on the section). */
function propertiesOf(section: TJson): TJson {
    return isPlainObject(section.properties) ? section.properties : {};
}

/** A short visible text of the section, used when its name says nothing more than its style. */
function textSnippet(section: TJson, fieldInfo: Record<string, { translatable: boolean }> | undefined): string | null {
    const translations = translationsOf(section);
    for (const fields of Object.values(translations)) {
        for (const [field, value] of Object.entries(fields)) {
            if (fieldInfo && fieldInfo[field] && !fieldInfo[field].translatable) continue;
            const content = contentOf(value);
            if (typeof content !== 'string' || content.trim() === '') continue;
            const text = (content.includes('<') ? htmlToText(content) : content).replace(/\s+/g, ' ').trim();
            if (text !== '') return text.length > 40 ? `${text.slice(0, 40)}…` : text;
        }
    }
    return null;
}

function sectionHeading(section: TJson, styleName: string, helpers: IPageCompareHelpers): string {
    const styleLabel = humanizeStyleName(styleName);
    // The editor names a new section "1794904888-container" (the style once more) and an imported one
    // "intro-1796139531"; the number only keeps names unique.
    const name = typeof section.section_name === 'string' ? section.section_name.replace(/^\d+-/, '').replace(/-\d{9,}$/, '') : '';
    if (name !== '' && name !== styleName) return `${styleLabel} “${name}”`;
    const snippet = textSnippet(section, helpers.fieldInfo?.[styleName]);
    return snippet ? `${styleLabel} “${snippet}”` : styleLabel;
}

function flattenSections(pageJson: unknown, helpers: IPageCompareHelpers): Map<string, IFlatSection> {
    const page = isPlainObject(pageJson) && isPlainObject(pageJson.page) ? pageJson.page : {};
    const sections = new Map<string, IFlatSection>();
    const walk = (list: unknown, parent: IFlatSection | null): void => {
        if (!Array.isArray(list)) return;
        list.filter(isPlainObject).forEach((json, index) => {
            const key = json.id !== undefined ? `id:${rawText(json.id)}` : `${parent?.key ?? 'page'}/${index}`;
            const styleName = typeof json.style_name === 'string' ? json.style_name : 'section';
            const heading = sectionHeading(json, styleName, helpers);
            const position = typeof json.position === 'number' ? json.position : index;
            const flat: IFlatSection = {
                key,
                json,
                styleName,
                heading,
                parentKey: parent?.key ?? null,
                ancestorKeys: parent ? [...parent.ancestorKeys, parent.key] : [],
                path: parent ? [...parent.path, parent.heading] : [],
                order: [...(parent?.order ?? []), position, index],
            };
            sections.set(key, flat);
            walk(json.children, flat);
        });
    };
    walk(page.sections, null);
    return sections;
}

function commonOrderChanged(olderKeys: string[], newerKeys: string[]): boolean {
    const newerSet = new Set(newerKeys);
    const olderSet = new Set(olderKeys);
    const a = olderKeys.filter((key) => newerSet.has(key));
    const b = newerKeys.filter((key) => olderSet.has(key));
    return a.some((key, i) => key !== b[i]);
}

function compareOrder(a: number[], b: number[]): number {
    for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
        if (a[i] !== b[i]) return (a[i] ?? 0) - (b[i] ?? 0);
    }
    return a.length - b.length;
}

export function compareVersionStructures(older: unknown, newer: unknown, helpers: IPageCompareHelpers = {}): IPageVersionChanges {
    const fieldInfo = helpers.fieldInfo ?? {};
    const languageName = (id: string): string => helpers.languageNames?.[id] ?? `Language ${id}`;
    const before = flattenSections(older, helpers);
    const after = flattenSections(newer, helpers);
    const headingOf = (key: string | null, inNewer = true): string => {
        if (key === null) return 'the page';
        return (inNewer ? after.get(key) ?? before.get(key) : before.get(key) ?? after.get(key))?.heading ?? 'a section';
    };

    const languages = new Map<string, ILanguageTexts>();
    const addText = (language: string, text: ITextChange): void => {
        let entry = languages.get(language);
        if (!entry) {
            entry = { languageId: language, languageName: languageName(language), added: 0, changed: 0, removed: 0, texts: [] };
            languages.set(language, entry);
        }
        entry[text.kind] += 1;
        entry.texts.push(text);
    };
    const textKind = (oldValue: unknown, newValue: unknown): ITextChange['kind'] =>
        isEmptyValue(oldValue) ? 'added' : isEmptyValue(newValue) ? 'removed' : 'changed';

    // The page itself: its settings, and its title and description per language.
    const pageOf = (json: unknown): TJson => (isPlainObject(json) && isPlainObject(json.page) ? json.page : {});
    const oldPage = pageOf(older);
    const newPage = pageOf(newer);
    const page: IFieldChange[] = [];
    for (const [field, label] of Object.entries(PAGE_SETTINGS)) {
        if (sameValue(oldPage[field], newPage[field])) continue;
        const type = field === 'is_headless' ? 'checkbox' : null;
        page.push({ field, label, oldValue: formatValue(oldPage[field], type), newValue: formatValue(newPage[field], type) });
    }
    const pageFields = (json: TJson): Record<string, TJson> => {
        const fields = isPlainObject(json.fields) ? json.fields : {};
        const result: Record<string, TJson> = {};
        for (const [field, values] of Object.entries(fields)) if (isPlainObject(values)) result[field] = values;
        return result;
    };
    const pageProperties = (json: TJson): TJson => (isPlainObject(json.properties) ? json.properties : {});
    const oldPageProperties = pageProperties(oldPage);
    const newPageProperties = pageProperties(newPage);
    for (const field of new Set([...Object.keys(oldPageProperties), ...Object.keys(newPageProperties)])) {
        if (sameValue(oldPageProperties[field], newPageProperties[field])) continue;
        const type = field === 'open_in_modal' ? 'checkbox' : null;
        page.push({
            field, label: PAGE_FIELD_LABELS[field] ?? humanizeFieldName(field),
            oldValue: formatValue(oldPageProperties[field], type), newValue: formatValue(newPageProperties[field], type),
        });
    }
    const oldPageFields = pageFields(oldPage);
    const newPageFields = pageFields(newPage);
    for (const field of new Set([...Object.keys(oldPageFields), ...Object.keys(newPageFields)])) {
        const label = PAGE_FIELD_LABELS[field] ?? humanizeFieldName(field);
        const oldValues = oldPageFields[field] ?? {};
        const newValues = newPageFields[field] ?? {};
        for (const language of new Set([...Object.keys(oldValues), ...Object.keys(newValues)])) {
            const oldValue = oldValues[language];
            const newValue = newValues[language];
            if (sameValue(oldValue, newValue)) continue;
            addText(language, {
                placeKey: 'page', place: 'Page', styleName: null, path: [], field, label,
                kind: textKind(oldValue, newValue), oldValue: formatValue(oldValue, null), newValue: formatValue(newValue, null),
            });
        }
    }

    const sections: ISectionChange[] = [];
    const orderOf = new Map<ISectionChange, number[]>();
    const push = (entry: ISectionChange, order: number[]): void => {
        sections.push(entry);
        orderOf.set(entry, order);
    };
    const nestedCount = (key: string, within: Map<string, IFlatSection>): number =>
        [...within.values()].filter((section) => section.ancestorKeys.includes(key)).length;

    for (const [key, section] of after) {
        const previous = before.get(key);
        if (!previous) {
            // Inside an added section, the added section already says it.
            if (section.parentKey !== null && !before.has(section.parentKey)) continue;
            push({
                key, heading: section.heading, styleName: section.styleName, canHaveChildren: section.json.can_have_children === 1,
                path: section.path, status: 'added', moved: null, nestedCount: nestedCount(key, after), notes: [], changes: [],
            }, section.order);
            continue;
        }

        const styleInfo = fieldInfo[section.styleName] ?? {};
        const changes: IFieldChange[] = [];
        for (const [field, setting] of Object.entries(SECTION_SETTINGS)) {
            if (sameValue(previous.json[field], section.json[field])) continue;
            changes.push({
                field, label: setting.label,
                oldValue: formatValue(previous.json[field], null, setting.code),
                newValue: formatValue(section.json[field], null, setting.code),
            });
        }

        const oldTranslations = translationsOf(previous.json);
        const newTranslations = translationsOf(section.json);
        const oldProperties = propertiesOf(previous.json);
        const newProperties = propertiesOf(section.json);
        const fieldNames = new Set<string>([...Object.keys(oldProperties), ...Object.keys(newProperties)]);
        for (const json of [previous.json, section.json]) {
            for (const [field, value] of Object.entries(json)) {
                if (!STRUCTURE_KEYS.has(field) && !(field in SECTION_SETTINGS) && isPlainObject(value) && 'content' in value) fieldNames.add(field);
            }
        }
        for (const translations of [oldTranslations, newTranslations]) {
            for (const fields of Object.values(translations)) for (const field of Object.keys(fields)) fieldNames.add(field);
        }

        for (const field of fieldNames) {
            const info = styleInfo[field];
            const label = info?.title ?? textLabel(field, (property) => styleInfo[property]?.title ?? undefined);
            const type = info?.type ?? null;
            const inLanguages = [oldTranslations, newTranslations].some((translations) =>
                Object.values(translations).some((fields) => field in fields));
            const translatable = info ? info.translatable : inLanguages;
            if (!translatable) {
                // The stored property, else the section's own value, which falls back to the style's default.
                const oldValue = contentOf(oldProperties[field] ?? previous.json[field]);
                const newValue = contentOf(newProperties[field] ?? section.json[field]);
                if (!sameValue(oldValue, newValue)) {
                    changes.push({ field, label, oldValue: formatValue(oldValue, type), newValue: formatValue(newValue, type) });
                }
                continue;
            }
            const languageIds = new Set([...Object.keys(oldTranslations), ...Object.keys(newTranslations)]);
            for (const language of languageIds) {
                const oldValue = contentOf(oldTranslations[language]?.[field]);
                const newValue = contentOf(newTranslations[language]?.[field]);
                if (sameValue(oldValue, newValue)) continue;
                addText(language, {
                    placeKey: key, place: section.heading, styleName: section.styleName, path: section.path, field, label,
                    kind: textKind(oldValue, newValue), oldValue: formatValue(oldValue, type), newValue: formatValue(newValue, type),
                });
            }
        }

        let moved: string | null = null;
        if (previous.parentKey !== section.parentKey) {
            moved = `Moved from ${headingOf(previous.parentKey, false)} into ${headingOf(section.parentKey)}`;
        }
        const childKeys = (within: Map<string, IFlatSection>, parentKey: string): string[] =>
            [...within.values()].filter((s) => s.parentKey === parentKey).map((s) => s.key);
        const notes = commonOrderChanged(childKeys(before, key), childKeys(after, key)) ? ['The order of the sections inside it changed.'] : [];

        if (changes.length === 0 && !moved && notes.length === 0) continue;
        push({
            key, heading: section.heading, styleName: section.styleName, canHaveChildren: section.json.can_have_children === 1,
            path: section.path, status: changes.length > 0 ? 'changed' : 'unchanged', moved, nestedCount: 0, notes, changes,
        }, section.order);
    }

    for (const [key, section] of before) {
        if (after.has(key)) continue;
        if (section.parentKey !== null && !after.has(section.parentKey)) continue;
        push({
            key, heading: section.heading, styleName: section.styleName, canHaveChildren: section.json.can_have_children === 1,
            path: section.path, status: 'removed', moved: null, nestedCount: nestedCount(key, before), notes: [], changes: [],
        }, section.order);
    }

    sections.sort((a, b) => compareOrder(orderOf.get(a) ?? [], orderOf.get(b) ?? []) || (a.status === 'removed' ? -1 : 1));

    const rootKeys = (within: Map<string, IFlatSection>): string[] => [...within.values()].filter((s) => s.parentKey === null).map((s) => s.key);
    const notes = commonOrderChanged(rootKeys(before), rootKeys(after)) ? ['The order of the sections on the page changed.'] : [];

    const languageList = [...languages.values()].sort((a, b) => Number(a.languageId) - Number(b.languageId));
    const total = page.length + notes.length
        + languageList.reduce((sum, language) => sum + language.texts.length, 0)
        + sections.reduce((sum, section) => sum + Math.max(1, section.changes.length + section.notes.length + (section.moved ? 1 : 0)), 0);

    return { page, notes, languages: languageList, sections, total, hasChanges: total > 0 };
}

function nameList(names: string[]): string {
    if (names.length <= 1) return names.join('');
    return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** At most `max` names in a sentence, the rest as a count: "A, B, C and 6 more". */
function shortList(names: string[], max = 3): string {
    return names.length <= max + 1 ? nameList(names) : `${names.slice(0, max).join(', ')} and ${names.length - max} more`;
}

/** Labels as words in a sentence: "Spacing", "CSS classes" -> "spacing and CSS classes". */
function labelPhrase(labels: string[]): string {
    const words = [...new Set(labels)].map((label) => (/^[A-Z]{2,}/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1)));
    return nameList(words);
}

/**
 * Plain sentences for the top of the comparison: sections added, removed and
 * moved, settings and texts changed, page settings. `subject` starts every
 * sentence ("Version 5", "The draft"); at most `cap` sentences, `more` counts the rest.
 */
export function summarizePageChanges(changes: IPageVersionChanges, subject: string, cap = 5): { sentences: string[]; more: number } {
    const all: string[] = [];
    const say = (rest: string): void => { all.push(`${subject} ${rest}`); };
    const parentPhrase = (section: ISectionChange): string => {
        const parent = section.path[section.path.length - 1];
        return parent ?? 'the page';
    };

    const added = changes.sections.filter((section) => section.status === 'added');
    const byParent = new Map<string, ISectionChange[]>();
    for (const section of added) byParent.set(parentPhrase(section), [...(byParent.get(parentPhrase(section)) ?? []), section]);
    if (byParent.size > 2) {
        say(`added ${added.length} sections in ${byParent.size} places: ${shortList(added.map((section) => section.heading))}.`);
    } else {
        for (const [parent, list] of byParent) {
            say(list.length === 1
                ? `added ${list[0]?.heading ?? ''} to ${parent}.`
                : `added ${list.length} sections to ${parent}: ${shortList(list.map((section) => section.heading))}.`);
        }
    }

    const removed = changes.sections.filter((section) => section.status === 'removed');
    if (removed.length > 0) {
        say(removed.length === 1
            ? `removed ${removed[0]?.heading ?? ''}.`
            : `removed ${removed.length} sections: ${shortList(removed.map((section) => section.heading))}.`);
    }

    const moved = changes.sections.filter((section) => section.moved);
    if (moved.length > 2) {
        say(`moved ${moved.length} sections: ${shortList(moved.map((section) => section.heading))}.`);
    } else {
        for (const section of moved) say(`moved ${section.heading} into ${parentPhrase(section)}.`);
    }

    const edited = changes.sections.filter((section) => section.changes.length > 0);
    if (edited.length > 2) {
        say(`changed the settings of ${edited.length} sections: ${shortList(edited.map((section) => section.heading))}.`);
    } else {
        for (const section of edited) say(`changed the ${labelPhrase(section.changes.map((change) => change.label))} of ${section.heading}.`);
    }

    // Texts: one sentence per section (or one for many), with the languages they are in.
    const places = new Map<string, { place: string; isPage: boolean; labels: string[]; languages: string[]; kinds: Set<ITextChange['kind']> }>();
    for (const language of changes.languages) {
        for (const text of language.texts) {
            const entry = places.get(text.placeKey) ?? { place: text.place, isPage: text.placeKey === 'page', labels: [], languages: [], kinds: new Set() };
            entry.labels.push(text.label);
            if (!entry.languages.includes(language.languageName)) entry.languages.push(language.languageName);
            entry.kinds.add(text.kind);
            places.set(text.placeKey, entry);
        }
    }
    const verbFor = (kinds: Set<ITextChange['kind']>): string => (kinds.size === 1 && kinds.has('added') ? 'added' : kinds.size === 1 && kinds.has('removed') ? 'removed' : 'changed');
    const placeList = [...places.values()];
    if (placeList.length > 2) {
        const languages = [...new Set(placeList.flatMap((entry) => entry.languages))];
        const kinds = new Set(placeList.flatMap((entry) => [...entry.kinds]));
        say(`${verbFor(kinds)} texts in ${placeList.length} places (${nameList(languages)}).`);
    } else {
        for (const entry of placeList) {
            const what = entry.isPage ? `the page's ${labelPhrase(entry.labels)}` : `the text of ${entry.place}`;
            say(`${verbFor(entry.kinds)} ${what} (${nameList(entry.languages)}).`);
        }
    }

    if (changes.page.length > 0) say(`changed the page's ${labelPhrase(changes.page.map((change) => change.label))}.`);
    if (changes.notes.length > 0) say('changed the order of the sections on the page.');
    for (const section of changes.sections) {
        if (section.notes.length > 0) say(`changed the order of the sections inside ${section.heading}.`);
    }

    return { sentences: all.slice(0, cap), more: Math.max(0, all.length - cap) };
}
