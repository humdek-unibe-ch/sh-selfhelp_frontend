/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { formatAdminDateTime, formatAdminDateTimeUtc } from '../../../../../../utils/date-time.utils';
import { AdminDateTime } from '../AdminDateTime';

const VALUE = '2026-12-04 13:05:00';

describe('AdminDateTime', () => {
    it('shows the time in the viewer zone in a <time> element with the exact instant', () => {
        renderWithProviders(<AdminDateTime value={VALUE} />);
        const time = screen.getByText(formatAdminDateTime(VALUE) as string);
        expect(time.tagName).toBe('TIME');
        expect(time).toHaveAttribute('datetime', new Date(2026, 11, 4, 13, 5).toISOString());
    });

    it('reads a time without a zone as UTC when told the endpoint sends UTC', () => {
        renderWithProviders(<AdminDateTime value={VALUE} zoneless="utc" />);
        const time = screen.getByText(formatAdminDateTime(VALUE, { zoneless: 'utc' }) as string);
        expect(time).toHaveAttribute('datetime', '2026-12-04T13:05:00.000Z');
    });

    it('renders UTC on the server, where the viewer zone is unknown, so hydration matches', () => {
        const html = renderToString(
            <MantineProvider>
                <AdminDateTime value={VALUE} zoneless="utc" />
            </MantineProvider>,
        );
        expect(html).toContain('4 Dec 2026, 13:05 UTC');
        expect(html).toContain(formatAdminDateTimeUtc(VALUE, 'utc'));
    });

    it('shows the fallback when there is no time', () => {
        renderWithProviders(<AdminDateTime value={null} fallback="Never" />);
        expect(screen.getByText('Never')).toBeInTheDocument();
    });
});
