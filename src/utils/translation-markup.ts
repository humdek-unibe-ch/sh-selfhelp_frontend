/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/**
 * Tag-safe translation markup checks for the Translations screen (brief K2).
 * Mirrors the backend `InlineMarkup` lexer enough for live warnings: source tags
 * by exact string, variables by `{{token}}`. Does not rebuild XLIFF/CSV.
 */

export type TMarkupTokenType = 'text' | 'open' | 'close' | 'single' | 'variable';

export interface IMarkupToken {
    type: TMarkupTokenType;
    id?: string;
    text?: string;
    raw?: string;
}

export interface ITagEntry {
    id: string;
    open: string | null;
    close: string | null;
    single: string | null;
}

export interface ITagTable {
    tags: Record<string, ITagEntry>;
}

type TScanTag = {
    kind: 'tag';
    raw: string;
    name: string;
    closing: boolean;
    self_closing: boolean;
};
type TScanPlain = { kind: 'text' | 'variable'; raw: string };
type TScanPiece = TScanTag | TScanPlain;

const VOID: Record<string, true> = {
    area: true,
    base: true,
    br: true,
    col: true,
    embed: true,
    hr: true,
    img: true,
    input: true,
    link: true,
    meta: true,
    param: true,
    source: true,
    track: true,
    wbr: true,
};

/**
 * Tag tokens only for stored HTML (K2a). `text` / `markdown` (and code, which
 * is format `text`) keep variables only.
 */
export function protectTagsForFormat(format: string): boolean {
    return format === 'html';
}

function tagEntry(
    id: string,
    open: string | null,
    close: string | null,
    single: string | null,
): ITagEntry {
    return { id, open, close, single };
}

function tokText(text: string): IMarkupToken {
    return { type: 'text', text };
}

function tokOpen(id: string): IMarkupToken {
    return { type: 'open', id };
}

function tokClose(id: string): IMarkupToken {
    return { type: 'close', id };
}

function tokSingle(id: string): IMarkupToken {
    return { type: 'single', id };
}

function tokVariable(id: string, raw: string): IMarkupToken {
    return { type: 'variable', id, raw };
}

function readTag(value: string, start: number): { piece: TScanTag; next: number } | null {
    const length = value.length;
    if (start >= length || value[start] !== '<') {
        return null;
    }
    if (start + 1 < length && (value[start + 1] === '!' || value[start + 1] === '?')) {
        return null;
    }
    let i = start + 1;
    let closing = false;
    if (i < length && value[i] === '/') {
        closing = true;
        i += 1;
    }
    if (i >= length || !/[A-Za-z]/.test(value[i]!)) {
        return null;
    }
    const nameStart = i;
    while (i < length && /[A-Za-z0-9:_-]/.test(value[i]!)) {
        i += 1;
    }
    const name = value.slice(nameStart, i).toLowerCase();
    let inQuote: string | null = null;
    while (i < length) {
        const ch = value[i]!;
        if (inQuote !== null) {
            if (ch === inQuote) {
                inQuote = null;
            }
            i += 1;
            continue;
        }
        if (ch === '"' || ch === "'") {
            inQuote = ch;
            i += 1;
            continue;
        }
        if (ch === '>') {
            const raw = value.slice(start, i + 1);
            const selfClosing = raw.slice(0, -1).trimEnd().endsWith('/');
            return {
                piece: {
                    kind: 'tag',
                    raw,
                    name,
                    closing,
                    self_closing: selfClosing,
                },
                next: i + 1,
            };
        }
        i += 1;
    }
    return null;
}

function scan(value: string, withTags: boolean): TScanPiece[] {
    const pieces: TScanPiece[] = [];
    const length = value.length;
    let i = 0;
    let text = '';
    while (i < length) {
        if (value[i] === '{' && i + 1 < length && value[i + 1] === '{') {
            const end = value.indexOf('}}', i + 2);
            if (end !== -1) {
                if (text !== '') {
                    pieces.push({ kind: 'text', raw: text });
                    text = '';
                }
                pieces.push({ kind: 'variable', raw: value.slice(i, end + 2) });
                i = end + 2;
                continue;
            }
        }
        if (withTags && value[i] === '<') {
            const tag = readTag(value, i);
            if (tag) {
                if (text !== '') {
                    pieces.push({ kind: 'text', raw: text });
                    text = '';
                }
                pieces.push(tag.piece);
                i = tag.next;
                continue;
            }
        }
        text += value[i];
        i += 1;
    }
    if (text !== '') {
        pieces.push({ kind: 'text', raw: text });
    }
    return pieces;
}

function registerTags(html: string, table: ITagTable, nextRef: { n: number }): void {
    const stack: Array<{ name: string; id: string }> = [];
    for (const piece of scan(html, true)) {
        if (piece.kind !== 'tag') {
            continue;
        }
        const bytes = piece.raw;
        const name = piece.name;
        const selfClosing = piece.self_closing || VOID[name] === true;
        const id = String(nextRef.n);

        if (piece.closing) {
            if (stack.length > 0 && stack[stack.length - 1]!.name === name) {
                const open = stack.pop()!;
                const openEntry = table.tags[open.id]!;
                openEntry.close = bytes;
                continue;
            }
            nextRef.n += 1;
            table.tags[id] = tagEntry(id, null, bytes, bytes);
            continue;
        }

        nextRef.n += 1;
        if (selfClosing) {
            table.tags[id] = tagEntry(id, null, null, bytes);
            continue;
        }
        table.tags[id] = tagEntry(id, bytes, null, null);
        stack.push({ name, id });
    }
    for (const left of stack) {
        const leftEntry = table.tags[left.id]!;
        if (leftEntry.close === null) {
            leftEntry.single = leftEntry.open;
            leftEntry.open = null;
        }
    }
}

/** Build the tag table of a source value (ids 1, 2, …). */
export function buildTagTable(source: string): ITagTable {
    const table: ITagTable = { tags: {} };
    const nextRef = { n: 1 };
    registerTags(source, table, nextRef);
    return table;
}

function claimTag(
    table: ITagTable,
    used: Record<string, true>,
    matches: (entry: ITagEntry) => boolean,
): string | null {
    for (const [id, entry] of Object.entries(table.tags)) {
        if (used[id]) {
            continue;
        }
        if (matches(entry)) {
            used[id] = true;
            return id;
        }
    }
    return null;
}

function tokenizeWithTags(value: string, table: ITagTable): IMarkupToken[] {
    const tokens: IMarkupToken[] = [];
    const varSeen: Record<string, string> = {};
    let varNext = 1;
    const used: Record<string, true> = {};
    const stack: string[] = [];

    for (const piece of scan(value, true)) {
        if (piece.kind === 'variable') {
            const raw = piece.raw;
            if (!varSeen[raw]) {
                varSeen[raw] = `v${varNext}`;
                varNext += 1;
            }
            tokens.push(tokVariable(varSeen[raw]!, raw));
            continue;
        }
        if (piece.kind === 'text') {
            if (piece.raw !== '') {
                tokens.push(tokText(piece.raw));
            }
            continue;
        }
        if (piece.kind !== 'tag') {
            continue;
        }

        const bytes = piece.raw;
        const name = piece.name;
        const selfClosing = piece.self_closing || VOID[name] === true;

        if (piece.closing) {
            if (stack.length > 0) {
                const openId = stack.pop()!;
                tokens.push(tokClose(openId));
                continue;
            }
            const id = claimTag(
                table,
                used,
                (e) => e.single === bytes || e.close === bytes,
            );
            if (id === null) {
                tokens.push(tokText(bytes));
                continue;
            }
            tokens.push(tokSingle(id));
            continue;
        }

        if (selfClosing) {
            const id = claimTag(table, used, (e) => e.single === bytes);
            if (id === null) {
                tokens.push(tokText(bytes));
                continue;
            }
            tokens.push(tokSingle(id));
            continue;
        }

        const id = claimTag(
            table,
            used,
            (e) =>
                e.open === bytes ||
                (e.single === bytes && e.open === null && e.close === null),
        );
        if (id === null) {
            tokens.push(tokText(bytes));
            continue;
        }
        const entry = table.tags[id]!;
        if (entry.open === null && entry.single !== null) {
            tokens.push(tokSingle(id));
        } else {
            stack.push(id);
            tokens.push(tokOpen(id));
        }
    }

    return tokens;
}

function tokenizeVariablesOnly(value: string): IMarkupToken[] {
    const tokens: IMarkupToken[] = [];
    const varSeen: Record<string, string> = {};
    let varNext = 1;
    for (const piece of scan(value, false)) {
        if (piece.kind === 'variable') {
            const raw = piece.raw;
            if (!varSeen[raw]) {
                varSeen[raw] = `v${varNext}`;
                varNext += 1;
            }
            tokens.push(tokVariable(varSeen[raw]!, raw));
            continue;
        }
        if (piece.raw !== '') {
            tokens.push(tokText(piece.raw));
        }
    }
    return tokens;
}

/**
 * Tokenize a value against the source's tag table.
 * When `protectTags` is false, only variables are tokenized (markdown/code).
 */
export function tokenizeMarkup(
    source: string,
    value: string,
    protectTags = true,
    table?: ITagTable,
): IMarkupToken[] {
    if (!protectTags) {
        return tokenizeVariablesOnly(value);
    }
    const tagTable = table ?? buildTagTable(source);
    return tokenizeWithTags(value, tagTable);
}

function sourceTagIds(tokens: IMarkupToken[]): Record<string, true> {
    const ids: Record<string, true> = {};
    for (const token of tokens) {
        if (
            token.id &&
            (token.type === 'open' || token.type === 'close' || token.type === 'single')
        ) {
            const id = token.id;
            if (id !== '' && id[0] !== 't' && id[0] !== 'v') {
                ids[id] = true;
            }
        }
    }
    return ids;
}

function variableSet(tokens: IMarkupToken[]): Set<string> {
    const set = new Set<string>();
    for (const token of tokens) {
        if (token.type === 'variable' && token.raw) {
            set.add(token.raw);
        }
    }
    return set;
}

/**
 * Import-style check: unknown / broken / crossed / missing source tag ids →
 * `tags_mismatch`; different variable sets → `variables_mismatch`; else null.
 */
export function checkMarkup(
    sourceTokens: IMarkupToken[],
    targetTokens: IMarkupToken[],
): 'tags_mismatch' | 'variables_mismatch' | null {
    const sourceIds = sourceTagIds(sourceTokens);
    const stack: string[] = [];
    const seen: Record<string, true> = {};

    for (const token of targetTokens) {
        const type = token.type;
        if (type === 'text' || type === 'variable') {
            continue;
        }
        const id = token.id ?? '';
        if (id === '') {
            return 'tags_mismatch';
        }
        if (!sourceIds[id] && !/^t[0-9]+$/.test(id)) {
            return 'tags_mismatch';
        }
        if (type === 'open') {
            stack.push(id);
            seen[id] = true;
            continue;
        }
        if (type === 'close') {
            if (stack.length === 0 || stack[stack.length - 1] !== id) {
                return 'tags_mismatch';
            }
            stack.pop();
            seen[id] = true;
            continue;
        }
        seen[id] = true;
    }
    if (stack.length > 0) {
        return 'tags_mismatch';
    }
    for (const id of Object.keys(sourceIds)) {
        if (!seen[id]) {
            return 'tags_mismatch';
        }
    }

    const sourceVars = variableSet(sourceTokens);
    const targetVars = variableSet(targetTokens);
    if (sourceVars.size !== targetVars.size) {
        return 'variables_mismatch';
    }
    for (const v of sourceVars) {
        if (!targetVars.has(v)) {
            return 'variables_mismatch';
        }
    }

    return null;
}

export interface IMarkupLiveCheck {
    formattingOk: boolean;
    missingTagCount: number;
    brokenOrUnknownTags: boolean;
    sourceVariableCount: number;
    targetMatchedVariableCount: number;
    missingVariables: string[];
    extraVariables: string[];
    refusal: 'tags_mismatch' | 'variables_mismatch' | null;
}

/**
 * Live screen check for the selected unit (warnings only; never blocks save).
 * Tags are counted only when `format` is `html` (K2a); variables for every format.
 */
export function liveMarkupCheck(
    source: string | null,
    target: string,
    format: string,
): IMarkupLiveCheck {
    const src = source ?? '';
    const protectTags = protectTagsForFormat(format);
    const table = protectTags ? buildTagTable(src) : { tags: {} };
    const sourceTokens = tokenizeMarkup(src, src, protectTags, table);
    const targetTokens = tokenizeMarkup(src, target, protectTags, table);
    const refusal = checkMarkup(sourceTokens, targetTokens);

    const sourceIds = sourceTagIds(sourceTokens);
    const seen: Record<string, true> = {};
    let brokenOrUnknownTags = false;
    const stack: string[] = [];
    for (const token of targetTokens) {
        if (token.type === 'text' || token.type === 'variable') {
            continue;
        }
        const id = token.id ?? '';
        if (id === '' || (!sourceIds[id] && !/^t[0-9]+$/.test(id))) {
            brokenOrUnknownTags = true;
            continue;
        }
        if (token.type === 'open') {
            stack.push(id);
            seen[id] = true;
        } else if (token.type === 'close') {
            if (stack.length === 0 || stack[stack.length - 1] !== id) {
                brokenOrUnknownTags = true;
            } else {
                stack.pop();
            }
            seen[id] = true;
        } else {
            seen[id] = true;
        }
    }
    if (stack.length > 0) {
        brokenOrUnknownTags = true;
    }
    let missingTagCount = 0;
    for (const id of Object.keys(sourceIds)) {
        if (!seen[id]) {
            missingTagCount += 1;
        }
    }

    const sourceVars = [...variableSet(sourceTokens)].sort();
    const targetVars = variableSet(targetTokens);
    const missingVariables = sourceVars.filter((v) => !targetVars.has(v));
    const extraVariables = [...targetVars].filter((v) => !sourceVars.includes(v)).sort();
    const targetMatchedVariableCount = sourceVars.length - missingVariables.length;

    return {
        formattingOk: missingTagCount === 0 && !brokenOrUnknownTags,
        missingTagCount,
        brokenOrUnknownTags,
        sourceVariableCount: sourceVars.length,
        targetMatchedVariableCount,
        missingVariables,
        extraVariables,
        refusal,
    };
}

/**
 * One-line plain text for the list: tags stripped when `format` is `html`,
 * variables kept as `{{token}}`.
 */
export function plainSourceLine(source: string | null, format: string): string {
    if (source == null || source === '') {
        return '';
    }
    const protectTags = protectTagsForFormat(format);
    const tokens = tokenizeMarkup(source, source, protectTags);
    let out = '';
    for (const token of tokens) {
        if (token.type === 'text') {
            out += decodeBasicEntities(token.text ?? '');
        } else if (token.type === 'variable') {
            out += token.raw ?? '';
        }
        // tags omitted
    }
    return out.replace(/\s+/g, ' ').trim();
}

function decodeBasicEntities(text: string): string {
    return text
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

/** Field label from `context` without the item prefix (`a › b › Text` → `b › Text`). */
export function fieldLabelFromContext(context: string): string {
    const parts = context.split(' › ').map((p) => p.trim()).filter(Boolean);
    if (parts.length <= 1) {
        return context;
    }
    return parts.slice(1).join(' › ');
}

/** Human sentences for the checks row. */
export function markupCheckMessages(check: IMarkupLiveCheck): {
    formatting: string;
    variables: string;
} {
    let formatting: string;
    if (check.formattingOk) {
        formatting = 'Formatting kept';
    } else if (check.missingTagCount > 0 && !check.brokenOrUnknownTags) {
        formatting =
            check.missingTagCount === 1
                ? '1 formatting tag missing'
                : `${check.missingTagCount} formatting tags missing`;
    } else if (check.brokenOrUnknownTags && check.missingTagCount === 0) {
        formatting = 'Formatting tags moved or unknown';
    } else {
        formatting = `${check.missingTagCount} formatting tag${check.missingTagCount === 1 ? '' : 's'} missing or broken`;
    }

    let variables: string;
    if (check.sourceVariableCount === 0) {
        variables =
            check.extraVariables.length === 0
                ? 'Variables: none'
                : `Variables: extra ${check.extraVariables.join(', ')}`;
    } else if (
        check.missingVariables.length === 0 &&
        check.extraVariables.length === 0
    ) {
        variables = `Variables: ${check.sourceVariableCount} of ${check.sourceVariableCount}`;
    } else if (check.missingVariables.length > 0) {
        variables = `Variables: ${check.targetMatchedVariableCount} of ${check.sourceVariableCount} (missing ${check.missingVariables.join(', ')})`;
    } else {
        variables = `Variables: ${check.sourceVariableCount} of ${check.sourceVariableCount} (extra ${check.extraVariables.join(', ')})`;
    }

    return { formatting, variables };
}
