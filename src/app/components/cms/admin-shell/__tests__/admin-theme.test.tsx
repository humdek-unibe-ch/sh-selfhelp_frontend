/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActionIcon, createTheme, MantineThemeProvider, mergeMantineTheme, DEFAULT_THEME, Select } from '@mantine/core';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { ADMIN_THEME, adminVariantColorResolver } from '../admin-theme';

const THEME = mergeMantineTheme(DEFAULT_THEME, createTheme({}));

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

    it('keeps a destructive subtle or light control red in dark mode, and light mode as Mantine draws it', () => {
        for (const variant of ['subtle', 'light']) {
            expect(adminVariantColorResolver({ color: 'red', theme: THEME, variant }).color).toBe(
                'light-dark(var(--mantine-color-red-light-color), var(--mantine-color-red-4))',
            );
        }
    });

    it('leaves neutral colours, explicit shades and other variants unchanged', () => {
        const unchanged = [
            { color: 'gray', variant: 'subtle' },
            { color: 'red.7', variant: 'subtle' },
            { color: 'red', variant: 'filled' },
            { color: 'red', variant: 'outline' },
        ];
        for (const input of unchanged) {
            const resolved = adminVariantColorResolver({ ...input, theme: THEME });
            expect(resolved.color).not.toContain('light-dark(');
        }
    });

    it('applies to an icon button rendered inside the admin theme', () => {
        renderWithProviders(
            <MantineThemeProvider theme={ADMIN_THEME}>
                <ActionIcon variant="subtle" color="red" aria-label="Delete record">x</ActionIcon>
            </MantineThemeProvider>,
        );
        const button = screen.getByRole('button', { name: 'Delete record' });
        expect(button.style.getPropertyValue('--ai-color')).toContain('var(--mantine-color-red-4)');
    });
});
