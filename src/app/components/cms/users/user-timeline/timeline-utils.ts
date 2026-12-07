/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import dayjs from 'dayjs';
import type { ITimelineEvent } from '../../../../../shared';

export interface ITimelineChainNode {
    event: ITimelineEvent;
    children: ITimelineChainNode[];
}

/** Local calendar day key for grouping (viewer local timezone). */
export function localDayKey(isoUtc: string): string {
    const d = new Date(isoUtc);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatTimelineDayHeading(isoUtc: string): string {
    return new Date(isoUtc).toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

/** "Thu, 4 Dec, 12:54" in the viewer's locale; the year only when it is not this year. */
export function formatTimelineDateTime(isoUtc: string): string {
    const date = new Date(isoUtc);
    return date.toLocaleString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
}

/** "in 3 hours" or "3 hours ago" in the viewer's locale, from `nowMs` (the participant's clock). */
export function formatRelativeTime(isoUtc: string, nowMs: number): string {
    const diffSeconds = Math.round((Date.parse(isoUtc) - nowMs) / 1000);
    const abs = Math.abs(diffSeconds);
    const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
    if (abs < 3600) return formatter.format(Math.round(diffSeconds / 60), 'minute');
    if (abs < 86_400) return formatter.format(Math.round(diffSeconds / 3600), 'hour');
    return formatter.format(Math.round(diffSeconds / 86_400), 'day');
}

export function formatTimelineLocalTime(isoUtc: string): string {
    return new Date(isoUtc).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
}

function buildTimelineForest(events: ITimelineEvent[]): ITimelineChainNode[] {
    const byId = new Map(events.map((e) => [e.id, e]));

    function childrenOf(parentId: string): ITimelineChainNode[] {
        return events
            .filter((e) => e.links.caused_by === parentId)
            .sort((a, b) => a.at.localeCompare(b.at))
            .map((e) => ({ event: e, children: childrenOf(e.id) }));
    }

    const roots = events.filter((e) => {
        const parent = e.links.caused_by;
        return parent === undefined || parent === '' || !byId.has(parent);
    });

    return roots
        .sort((a, b) => b.at.localeCompare(a.at))
        .map((e) => ({ event: e, children: childrenOf(e.id) }));
}

/**
 * The chains of all loaded events, grouped by the local day of their first event, newest first. A chain is built
 * before the days are split, so an effect on a later day stays under its cause.
 */
export function groupChainsByDay(events: ITimelineEvent[]): { dayKey: string; heading: string; chains: ITimelineChainNode[] }[] {
    const days = new Map<string, ITimelineChainNode[]>();
    for (const chain of buildTimelineForest(events)) {
        const key = localDayKey(chain.event.at);
        days.set(key, [...(days.get(key) ?? []), chain]);
    }
    return [...days.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([dayKey, chains]) => ({ dayKey, heading: formatTimelineDayHeading(chains[0].event.at), chains }));
}

/** Count every node in a chain subtree (including nested children). */
export function countChainNodes(node: ITimelineChainNode): number {
    return 1 + node.children.reduce((sum, child) => sum + countChainNodes(child), 0);
}

export function formatDateParam(value: Date | string | null | undefined): string | undefined {
    if (value === null || value === undefined || value === '') return undefined;
    return dayjs(value).format('YYYY-MM-DD');
}

export interface ITimelineActionOption {
    value: string;
    label: string;
}

/** Distinct actions referenced by the loaded job / trigger events: the choices of the action filter. */
export function distinctActionsFromEvents(events: ITimelineEvent[]): ITimelineActionOption[] {
    const seen = new Map<number, string>();
    for (const event of events) {
        if (!event.visible || event.detail === null) continue;
        const detail = event.detail as Record<string, unknown>;
        const action = detail.action;
        if (action !== null && typeof action === 'object' && !Array.isArray(action)) {
            const id = (action as { id?: unknown }).id;
            const name = (action as { name?: unknown }).name;
            if (typeof id === 'number' && typeof name === 'string') {
                seen.set(id, name);
            }
        }
        const actionId = event.refs.action_id;
        if (typeof actionId === 'number' && !seen.has(actionId)) {
            seen.set(actionId, `Action ${actionId}`);
        }
    }
    return [...seen.entries()]
        .sort(([a], [b]) => a - b)
        .map(([id, name]) => ({ value: String(id), label: name }));
}

/**
 * The choices of the action filter so far. The server returns only the events of the chosen action, so the
 * loaded events alone would shrink the list to that action: the actions seen before stay. A name replaces the
 * `Action <id>` a line without a name was given.
 */
export function mergeActionOptions(
    known: ITimelineActionOption[],
    fresh: ITimelineActionOption[],
): ITimelineActionOption[] {
    const byValue = new Map(known.map((option) => [option.value, option]));
    for (const option of fresh) {
        const before = byValue.get(option.value);
        if (before === undefined || before.label === `Action ${option.value}`) {
            byValue.set(option.value, option);
        }
    }
    if (byValue.size === known.length && known.every((option) => byValue.get(option.value) === option)) {
        return known;
    }
    return [...byValue.values()].sort((a, b) => Number(a.value) - Number(b.value));
}

export function isRecordKind(kind: string): boolean {
    return kind.startsWith('record_');
}

export function isJobKind(kind: string): boolean {
    return kind.startsWith('job_');
}

export function isTriggerKind(kind: string): boolean {
    return kind === 'trigger_skipped';
}

export function isMembershipKind(kind: string): boolean {
    return kind === 'group_joined' || kind === 'group_left' || kind === 'role_added' || kind === 'role_removed';
}