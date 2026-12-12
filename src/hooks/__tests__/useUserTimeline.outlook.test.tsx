/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { ITimelineEvent } from '../../shared';

const { getTimeline } = vi.hoisted(() => ({ getTimeline: vi.fn() }));

vi.mock('../../api/admin/timeline.api', () => ({ AdminTimelineApi: { getTimeline, moveTestClock: vi.fn() } }));

import { USER_TIMELINE_QUERY_KEYS, useTimelineOutlook } from '../useUserTimeline';

const subject = { user_id: 42, label: 'P', is_test: false, test_clock_offset_seconds: 0 };

function event(id: string): ITimelineEvent {
    return {
        id,
        at: '2026-12-03T10:00:00.000Z',
        kind: 'job_planned',
        actor: { user_id: null, label: null, kind: 'system' },
        refs: {},
        title: id,
        detail: null,
        links: {},
        visible: true,
    };
}

function wrapperFor(client: QueryClient) {
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

describe('useTimelineOutlook', () => {
    beforeEach(() => {
        getTimeline.mockReset();
    });

    it('reads the job and trigger lines on its own, newest first, 200 at a time', async () => {
        getTimeline.mockResolvedValue({ subject, events: [event('a')], next_cursor: null });
        const client = new QueryClient();
        const { result } = renderHook(() => useTimelineOutlook(42), { wrapper: wrapperFor(client) });
        await waitFor(() => expect(result.current.data).toBeDefined());
        expect(getTimeline).toHaveBeenCalledTimes(1);
        expect(getTimeline).toHaveBeenCalledWith(42, {
            kinds: ['job_planned', 'job_converted', 'job_failed', 'job_skipped', 'job_cancelled', 'trigger_skipped'],
            limit: 200,
            cursor: null,
        });
        expect(result.current.data?.truncated).toBe(false);
    });

    it('follows the cursor up to five pages and says when it stopped early', async () => {
        getTimeline.mockImplementation(async (_userId: number, params: { cursor?: string | null }) => ({
            subject,
            events: [event(`e-${params.cursor ?? 'first'}`)],
            next_cursor: 'more',
        }));
        const client = new QueryClient();
        const { result } = renderHook(() => useTimelineOutlook(42), { wrapper: wrapperFor(client) });
        await waitFor(() => expect(result.current.data).toBeDefined());
        expect(getTimeline).toHaveBeenCalledTimes(5);
        expect(result.current.data?.events).toHaveLength(5);
        expect(result.current.data?.truncated).toBe(true);
    });

    it('is cached under the participant\'s timeline key, so the test clock invalidates it with the history', async () => {
        getTimeline.mockResolvedValue({ subject, events: [], next_cursor: null });
        const client = new QueryClient();
        const { result } = renderHook(() => useTimelineOutlook(42), { wrapper: wrapperFor(client) });
        await waitFor(() => expect(result.current.data).toBeDefined());
        const keys = client.getQueryCache().getAll().map((query) => query.queryKey);
        expect(keys).toHaveLength(1);
        expect(keys[0].slice(0, USER_TIMELINE_QUERY_KEYS.forUser(42).length)).toEqual([...USER_TIMELINE_QUERY_KEYS.forUser(42)]);
    });

    it('does not read anything for an invalid participant id', () => {
        const client = new QueryClient();
        renderHook(() => useTimelineOutlook(0), { wrapper: wrapperFor(client) });
        expect(getTimeline).not.toHaveBeenCalled();
    });
});
