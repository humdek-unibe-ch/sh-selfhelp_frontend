/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { distinctActionsFromEvents, formatDateParam, groupChainsByDay, mergeActionOptions } from '../timeline-utils';
import type { ITimelineEvent } from '../../../../../../shared';

function event(at: string, id: string): ITimelineEvent {
    return {
        id,
        at,
        kind: 'record_saved',
        actor: { user_id: 1, label: 'A', kind: 'user' },
        refs: {},
        title: id,
        detail: null,
        links: {},
        visible: true,
    };
}

describe('timeline-utils', () => {
    beforeEach(() => {
        vi.stubEnv('TZ', 'UTC');
    });

    it('groups chains by the local day of their first event, newest first', () => {
        const effect = event('2026-11-28T09:00:00.000Z', 'effect');
        effect.links = { caused_by: 'older' };
        const groups = groupChainsByDay([
            event('2026-11-26T12:00:00.000Z', 'older'),
            event('2026-11-27T12:00:00.000Z', 'newer'),
            effect,
        ]);
        expect(groups).toHaveLength(2);
        expect(groups[0].chains[0].event.id).toBe('newer');
        expect(groups[1].chains[0].event.id).toBe('older');
        expect(groups[1].chains[0].children[0].event.id).toBe('effect');
    });

    it('lists each action of the visible job and trigger lines once, by id, named when the line names it', () => {
        const alpha = event('2026-11-27T12:00:00.000Z', 'alpha');
        alpha.detail = { action: { id: 1, name: 'Alpha' } };
        alpha.refs = { action_id: 1 };
        const alphaAgain = event('2026-11-27T11:30:00.000Z', 'alpha-again');
        alphaAgain.detail = { action: { id: 1, name: 'Alpha' } };
        alphaAgain.refs = { action_id: 1 };
        const unnamed = event('2026-11-27T11:00:00.000Z', 'unnamed');
        unnamed.detail = { job: { id: 9 } };
        unnamed.refs = { action_id: 3, job_id: 9 };
        const hidden = event('2026-11-27T10:00:00.000Z', 'hidden');
        hidden.visible = false;
        hidden.refs = { action_id: 4 };

        expect(distinctActionsFromEvents([alpha, alphaAgain, unnamed, hidden])).toEqual([
            { value: '1', label: 'Alpha' },
            { value: '3', label: 'Action 3' },
        ]);
    });

    it('keeps the actions seen before when the server sends only the chosen action', () => {
        const known = [
            { value: '1', label: 'Alpha' },
            { value: '2', label: 'Beta' },
        ];
        // The filter is on: the loaded events name one action only.
        expect(mergeActionOptions(known, [{ value: '2', label: 'Beta' }])).toBe(known);
        // A new action is added in id order; a name replaces the placeholder of an unnamed line.
        expect(
            mergeActionOptions(
                [{ value: '3', label: 'Action 3' }, ...known],
                [
                    { value: '3', label: 'Gamma' },
                    { value: '0', label: 'Zero' },
                ],
            ),
        ).toEqual([
            { value: '0', label: 'Zero' },
            { value: '1', label: 'Alpha' },
            { value: '2', label: 'Beta' },
            { value: '3', label: 'Gamma' },
        ]);
    });

    it('formats date params as YYYY-MM-DD for timeline from/to filters', () => {
        expect(formatDateParam(new Date('2026-11-05T15:00:00.000Z'))).toBe('2026-11-05');
        expect(formatDateParam(new Date('2026-11-01T00:00:00.000Z'))).toBe('2026-11-01');
        expect(formatDateParam(new Date('2026-11-30T00:00:00.000Z'))).toBe('2026-11-30');
    });
});