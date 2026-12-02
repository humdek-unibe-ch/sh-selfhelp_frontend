/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/** One value that differs between two JSON documents, named by its path. */
export interface IJsonLeafChange {
    path: string;
    /** JSON text of the old value, `null` when the path did not exist. */
    before: string | null;
    /** JSON text of the new value, `null` when the path no longer exists. */
    after: string | null;
}

/** An item of a list is named by its stable `key` when it has one, so a moved block still compares to itself. */
function itemSegment(item: unknown, index: number): string {
    if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
        const key = (item as Record<string, unknown>).key;
        if (typeof key === 'string' && key !== '') {
            return key;
        }
    }
    return String(index);
}

function flatten(value: unknown, path: string, out: Map<string, string>): void {
    if (Array.isArray(value)) {
        if (value.length === 0) {
            out.set(path, '[]');
            return;
        }
        value.forEach((item, index) => flatten(item, `${path}[${itemSegment(item, index)}]`, out));
        return;
    }
    if (value !== null && typeof value === 'object') {
        const entries = Object.entries(value as Record<string, unknown>);
        if (entries.length === 0) {
            out.set(path, '{}');
            return;
        }
        for (const [name, child] of entries) {
            flatten(child, path === '' ? name : `${path}.${name}`, out);
        }
        return;
    }
    out.set(path, JSON.stringify(value));
}

function parseJsonContainer(text: string | null | undefined): unknown {
    if (typeof text !== 'string') {
        return undefined;
    }
    const trimmed = text.trim();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
        return undefined;
    }
    try {
        return JSON.parse(trimmed) as unknown;
    } catch {
        return undefined;
    }
}

/**
 * The values that differ between two JSON texts, one entry per changed path (sorted by path).
 * Returns `null` when either text is not a JSON object or list, so the caller can show the texts as they are.
 */
export function diffJsonTexts(before: string | null | undefined, after: string | null | undefined): IJsonLeafChange[] | null {
    const oldDoc = parseJsonContainer(before);
    const newDoc = parseJsonContainer(after);
    if (oldDoc === undefined || newDoc === undefined) {
        return null;
    }

    const oldValues = new Map<string, string>();
    const newValues = new Map<string, string>();
    flatten(oldDoc, '', oldValues);
    flatten(newDoc, '', newValues);

    const paths = [...new Set([...oldValues.keys(), ...newValues.keys()])].sort();
    const changes: IJsonLeafChange[] = [];
    for (const path of paths) {
        const oldValue = oldValues.get(path) ?? null;
        const newValue = newValues.get(path) ?? null;
        if (oldValue !== newValue) {
            changes.push({ path: path === '' ? '(whole document)' : path, before: oldValue, after: newValue });
        }
    }
    return changes;
}
