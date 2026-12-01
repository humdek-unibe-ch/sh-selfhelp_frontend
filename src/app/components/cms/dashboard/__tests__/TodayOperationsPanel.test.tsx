/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import type { IAnalyticsToday } from '../../../../../types/responses/admin/analytics.types';
import { TodayOperationsPanel } from '../TodayOperationsPanel';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('../AttentionDashboardLink', () => ({
    AttentionDashboardLink: () => null,
}));

function today(byStatus: Record<string, number>): IAnalyticsToday {
    return {
        date: '2026-11-28',
        scheduled_jobs: { due_today: 6, executed_today: 2, by_status: byStatus },
        data: { entries_today: 1, users_submitted_today: 1, total_tables: 2, total_rows: 30 },
        visits: { views_today: 5, unique_visitors_today: 3, web_views_today: 4, mobile_views_today: 1 },
    };
}

describe('TodayOperationsPanel jobs by status', () => {
    it('words every status the way the jobs screens do, including skipped and delivery unknown', () => {
        renderWithProviders(
            <TodayOperationsPanel
                today={today({ queued: 2, skipped: 1, DELIVERY_UNKNOWN: 1, done: 2 })}
                isLoading={false}
            />,
        );
        expect(screen.getByText('Queued: 2')).toBeInTheDocument();
        expect(screen.getByText('Skipped: 1')).toBeInTheDocument();
        expect(screen.getByText('Delivery unknown: 1')).toBeInTheDocument();
        expect(screen.getByText('Done: 2')).toBeInTheDocument();
    });

    it('shows a status it does not know as the server sent it', () => {
        renderWithProviders(<TodayOperationsPanel today={today({ paused_by_plugin: 4 })} isLoading={false} />);
        expect(screen.getByText('paused_by_plugin: 4')).toBeInTheDocument();
    });
});
