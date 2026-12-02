/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * A line diff of two pretty-printed page versions, for the
 * "Technical details (JSON)" part of the page version comparison: which lines
 * went, which came, and long unchanged stretches folded away. A
 * longest-common-subsequence diff, split at lines found once on each side
 * when the input is big (patience diff); the project has no diff library.
 */

export interface IDiffLine {
    kind: 'same' | 'added' | 'removed';
    text: string;
}

/** Shown lines, or a run of unchanged lines folded into one "… n unchanged lines" row. */
export type TDiffBlock = { kind: 'lines'; lines: IDiffLine[] } | { kind: 'folded'; lines: IDiffLine[] };

// Above this many table cells (about 2000 x 2000 changed lines) the lines are first split at the lines
// found exactly once on each side (patience diff); a part still too big shows as removed then added.
const MAX_TABLE_CELLS = 4_000_000;

/** The page structure as stored, two spaces per level, one line per entry. */
export function jsonLines(definition: unknown): string[] {
    return JSON.stringify(definition ?? null, null, 2).split('\n');
}

export function diffLines(older: string[], newer: string[]): IDiffLine[] {
    // The common start and end need no table.
    let start = 0;
    while (start < older.length && start < newer.length && older[start] === newer[start]) start += 1;
    let end = 0;
    while (end < older.length - start && end < newer.length - start && older[older.length - 1 - end] === newer[newer.length - 1 - end]) end += 1;

    const a = older.slice(start, older.length - end);
    const b = newer.slice(start, newer.length - end);
    const middle = (a.length + 1) * (b.length + 1) > MAX_TABLE_CELLS ? anchoredDiff(a, b) : tableDiff(a, b);

    return [
        ...older.slice(0, start).map((text) => ({ kind: 'same' as const, text })),
        ...middle,
        ...older.slice(older.length - end).map((text) => ({ kind: 'same' as const, text })),
    ];
}

/** Longest common subsequence by table, for parts small enough to hold one. */
function tableDiff(a: string[], b: string[]): IDiffLine[] {
    const lines: IDiffLine[] = [];
    // lengths[i * width + j]: the longest common subsequence of a[i..] and b[j..].
    const width = b.length + 1;
    const lengths = new Uint32Array((a.length + 1) * width);
    for (let i = a.length - 1; i >= 0; i -= 1) {
        for (let j = b.length - 1; j >= 0; j -= 1) {
            lengths[i * width + j] = a[i] === b[j]
                ? lengths[(i + 1) * width + j + 1]! + 1
                : Math.max(lengths[(i + 1) * width + j]!, lengths[i * width + j + 1]!);
        }
    }
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
        if (i < a.length && j < b.length && a[i] === b[j]) {
            lines.push({ kind: 'same', text: a[i]! });
            i += 1;
            j += 1;
        } else if (i < a.length && (j === b.length || lengths[(i + 1) * width + j]! >= lengths[i * width + j + 1]!)) {
            // Removed lines come before the lines that replace them.
            lines.push({ kind: 'removed', text: a[i]! });
            i += 1;
        } else {
            lines.push({ kind: 'added', text: b[j]! });
            j += 1;
        }
    }
    return lines;
}

/**
 * A big part is split at the lines that occur exactly once on each side and
 * keep their order (ids, texts); the pieces between them are diffed on their own.
 */
function anchoredDiff(a: string[], b: string[]): IDiffLine[] {
    const counts = new Map<string, { a: number; b: number; ia: number; ib: number }>();
    a.forEach((text, index) => { const c = counts.get(text) ?? { a: 0, b: 0, ia: 0, ib: 0 }; c.a += 1; c.ia = index; counts.set(text, c); });
    b.forEach((text, index) => { const c = counts.get(text) ?? { a: 0, b: 0, ia: 0, ib: 0 }; c.b += 1; c.ib = index; counts.set(text, c); });
    const pairs = [...counts.values()].filter((c) => c.a === 1 && c.b === 1).map((c) => [c.ia, c.ib] as const).sort((x, y) => x[0] - y[0]);
    if (pairs.length === 0) {
        return [...a.map((text) => ({ kind: 'removed' as const, text })), ...b.map((text) => ({ kind: 'added' as const, text }))];
    }

    // The longest run of pairs in order on both sides (patience sorting).
    const tails: number[] = [];
    const previous: number[] = new Array<number>(pairs.length).fill(-1);
    pairs.forEach(([, ib], index) => {
        let low = 0;
        let high = tails.length;
        while (low < high) {
            const mid = (low + high) >> 1;
            if (pairs[tails[mid]!]![1] < ib) low = mid + 1;
            else high = mid;
        }
        if (low > 0) previous[index] = tails[low - 1]!;
        tails[low] = index;
    });
    const anchors: (readonly [number, number])[] = [];
    for (let index = tails[tails.length - 1] ?? -1; index >= 0; index = previous[index]!) anchors.unshift(pairs[index]!);

    const lines: IDiffLine[] = [];
    let ia = 0;
    let ib = 0;
    for (const [anchorA, anchorB] of anchors) {
        lines.push(...diffLines(a.slice(ia, anchorA), b.slice(ib, anchorB)));
        lines.push({ kind: 'same', text: a[anchorA]! });
        ia = anchorA + 1;
        ib = anchorB + 1;
    }
    lines.push(...diffLines(a.slice(ia), b.slice(ib)));
    return lines;
}

/**
 * Keeps `context` unchanged lines around every change and folds the rest
 * of an unchanged run, when that hides at least `minFolded` lines.
 */
export function foldUnchanged(lines: IDiffLine[], context = 3, minFolded = 4): TDiffBlock[] {
    const blocks: TDiffBlock[] = [];
    const show = (shown: IDiffLine[]): void => {
        if (shown.length === 0) return;
        const last = blocks[blocks.length - 1];
        if (last?.kind === 'lines') last.lines.push(...shown);
        else blocks.push({ kind: 'lines', lines: [...shown] });
    };
    let index = 0;
    while (index < lines.length) {
        if (lines[index]!.kind !== 'same') {
            show([lines[index]!]);
            index += 1;
            continue;
        }
        let runEnd = index;
        while (runEnd < lines.length && lines[runEnd]!.kind === 'same') runEnd += 1;
        const run = lines.slice(index, runEnd);
        const keepBefore = index === 0 ? 0 : context;
        const keepAfter = runEnd === lines.length ? 0 : context;
        if (run.length - keepBefore - keepAfter >= minFolded) {
            show(run.slice(0, keepBefore));
            blocks.push({ kind: 'folded', lines: run.slice(keepBefore, run.length - keepAfter) });
            show(run.slice(run.length - keepAfter));
        } else {
            show(run);
        }
        index = runEnd;
    }
    return blocks;
}
