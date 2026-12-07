/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineThemeProvider, Select } from '@mantine/core';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { ADMIN_THEME } from '../admin-theme';

describe('admin theme', () => {
    it('docks every admin dropdown and date picker to its input (no gap)', () => {
        const components = ADMIN_THEME.components ?? {};
        for (const name of ['Select', 'MultiSelect', 'Autocomplete', 'TagsInput']) {
            expect(components[name]?.defaultProps).toMatchObject({ comboboxProps: { offset: 0 } });
        }
        for (const name of ['DateInput', 'DatePickerInput', 'DateTimePicker', 'MonthPickerInput', 'YearPickerInput']) {
            expect(components[name]?.defaultProps).toMatchObject({ popoverProps: { offset: 0, width: 'target' } });
        }
    });

    it('marks a select inside the admin with the docked style, and leaves one outside alone', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <>
                <MantineThemeProvider theme={ADMIN_THEME}>
                    <Select label="Inside" data={['One']} />
                </MantineThemeProvider>
                <Select label="Outside" data={['Two']} />
            </>,
        );
        const inside = screen.getAllByLabelText('Inside')[0];
        const outside = screen.getAllByLabelText('Outside')[0];
        expect(inside.className).not.toBe(outside.className);
        await user.click(inside);
        expect(inside).toHaveAttribute('data-expanded');
    });
});
